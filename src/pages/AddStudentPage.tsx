import React, { useState, useMemo, useEffect } from 'react';
import {
  UserPlus, CreditCard, Hash, Fingerprint,
  GraduationCap, Building2, Home, Users,
  Check, ChevronDown, Calendar, User, ArrowRightLeft, Database, Search, X, AlertCircle, Upload, ArrowLeft
} from 'lucide-react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { akademikApi, syncHijrahApi, studentsApi, type AkademikAnggotaKelas, type AkademikKelas, type AkademikOp } from '@/services/sipaksaApi';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { formatInstitution } from '@/lib/utils';
import { useNotifications } from '@/contexts/NotificationContext';
import { useStudentData } from '@/hooks/useStudentData';
import { useDuplicateCheck, checkDuplicate } from '@/hooks/useDuplicateCheck';
import { DuplicateWarning } from '@/components/DuplicateWarning';
import { fetchSpmbStudents } from '@/services/spmbService';
import { generateNextIdSantri, isValidIdSantri } from '@/utils/idSantriGenerator';

// Define a local interface for student data fetched from Firestore
interface FirestoreStudent {
  id: string;
  nama: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  kelas: string;
  tingkat: string;
  guruHalaqah?: string;
  dormitory: string;
  points: number;
  tanggalLahir?: string;
  alamat?: string;
  totalHafalan?: number;
  targetJuz?: number;
  status?: string;
  createdAt: Date;
  updatedAt?: Date;
}

// Define a type for student data during bulk import
type BulkImportStudentData = {
  nama: string;
  nis: string;
  id_santri?: string;
  noTes?: string;
  nisn?: string;
  nik?: string;
  kelas: string;
  tingkat: string;
  guruHalaqah?: string;
  dormitory: string;
  points?: number;
  tanggalLahir?: string;
  alamat?: string;
  totalHafalan?: number;
  targetJuz?: number;
  status?: string;
  jenisKelamin?: string;
  tempatLahir?: string;
  namaAyah?: string;
  namaIbu?: string;
  hpOrtu?: string;
  angkatan?: string;
};

const LEMBAGA_OPTIONS = [
  { value: 'SDITA', label: 'SDITA' },
  { value: 'SMPITA', label: 'SMPITA' },
  { value: 'SMAITA', label: 'SMAITA' },
  { value: 'MTA', label: 'MTA' },
];

const initialSingleForm = {
  nama: '', nisn: '', nis: '', nik: '', jenisKelamin: '',
  kelas: '', lembaga: '', statusAsrama: 'Non Asrama', guruHalaqah: '',
  tempatLahir: '', tanggalLahir: '', alamat: '',
  namaAyah: '', namaIbu: '', hpOrtu: '', angkatan: '',
};

const REQUIRED_SINGLE_FIELDS = ['nama', 'nisn', 'nik', 'kelas', 'lembaga'] as const;

function digitsOnly(v: string) { return v.replace(/\D/g, ''); }

const AddStudentPage = () => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { addNotification, notifyAdmins } = useNotifications();
  const { students: allStudents, refetchStudents } = useStudentData();

  const [singleForm, setSingleForm] = useState(initialSingleForm);
  const [singleFormTouched, setSingleFormTouched] = useState<Record<string, boolean>>({});

  // === DETEKSI DUPLIKAT REAL-TIME ===
  // Sertakan identitas ortu & tgl lahir agar nama-sama bisa dikonfirmasi lebih akurat
  const duplicateCandidate = useMemo(() => ({
    nama: singleForm.nama,
    nis: singleForm.nis,
    nisn: singleForm.nisn,
    nik: singleForm.nik,
    namaAyah: singleForm.namaAyah,
    namaIbu: singleForm.namaIbu,
    hpOrtu: singleForm.hpOrtu,
    tanggalLahir: singleForm.tanggalLahir,
  }), [
    singleForm.nama, singleForm.nis, singleForm.nisn, singleForm.nik,
    singleForm.namaAyah, singleForm.namaIbu, singleForm.hpOrtu, singleForm.tanggalLahir,
  ]);
  const duplicateResult = useDuplicateCheck(duplicateCandidate, allStudents);

  // SPMB Calon Santri States
  const [spmbDialogOpen, setSpmbDialogOpen] = useState(false);
  const [spmbStudents, setSpmbStudents] = useState<any[]>([]);
  const [selectedSpmbIds, setSelectedSpmbIds] = useState<Set<string>>(new Set());
  const [fetchingSpmb, setFetchingSpmb] = useState(false);
  const [spmbSearchQuery, setSpmbSearchQuery] = useState('');
  const [spmbFilterLembaga, setSpmbFilterLembaga] = useState('ALL');
  const [spmbFilterLulusOnly, setSpmbFilterLulusOnly] = useState(true);

  // Hijrah Santri Aktif States
  const [hijrahDialogOpen, setHijrahDialogOpen] = useState(false);
  const [hijrahStudentsList, setHijrahStudentsList] = useState<any[]>([]);
  const [selectedHijrahIds, setSelectedHijrahIds] = useState<Set<string>>(new Set());
  const [fetchingHijrah, setFetchingHijrah] = useState(false);
  const [importingHijrah, setImportingHijrah] = useState(false);
  const [hijrahSearchQuery, setHijrahSearchQuery] = useState('');
  const [hijrahFilterLembaga, setHijrahFilterLembaga] = useState('ALL');
  const [hijrahFilterStatus, setHijrahFilterStatus] = useState('ALL');
  const [hijrahCardLembaga, setHijrahCardLembaga] = useState('SMPITA');

  // Autocheck lulus ketika data SPMB berhasil dimuat
  useEffect(() => {
    if (spmbStudents && spmbStudents.length > 0) {
      const autoSelected = spmbStudents
        .filter((s: any) => s.kelulusan === 'LULUS')
        .map((s: any) => s.id);
      setSelectedSpmbIds(new Set(autoSelected));
    } else {
      setSelectedSpmbIds(new Set());
    }
  }, [spmbStudents]);

  const handleFetchSpmb = async () => {
    setFetchingSpmb(true);
    try {
      const syncResult = await syncHijrahApi.sync('spmb');
      const data = await fetchSpmbStudents();
      
      setSpmbStudents(data);
      
      setSpmbDialogOpen(true);
      toast({
        title: 'Sinkronisasi Hijrah Berhasil',
        description: `${syncResult.spmb?.updated ?? data.length} data calon santri diperbarui dari Hijrah API.`,
      });
    } catch (err: any) {
      toast({ 
        title: 'Koneksi Gagal', 
        description: err.message || 'Tidak dapat terhubung ke Hijrah API.', 
        variant: 'destructive' 
      });
    } finally {
      setFetchingSpmb(false);
    }
  };

  const handleImportSelectedSpmb = async () => {
    const selectedList = spmbStudents.filter(s => selectedSpmbIds.has(s.id));
    if (selectedList.length === 0) {
      toast({ title: 'Pilih santri terlebih dahulu', description: 'Centang calon santri yang ingin Anda impor.', variant: 'destructive' });
      return;
    }
    
    const mappedData = selectedList.map(s => {
      const details = s.data || {};
      let targetKelas = 'Calon';
      const t = String(s.lembaga || '').toUpperCase();
      if (t.includes('SMA')) targetKelas = 'Calon SMA';
      else if (t.includes('SMP')) targetKelas = 'Calon SMP';
      else if (t.includes('SD')) targetKelas = 'Calon SD';
      else if (t.includes('MTA')) targetKelas = 'Calon MTA';

      // Clean NIK
      const cleanNik = String(details.nik || '').replace(/'/g, '').trim();

      return {
        nama: details.namaSiswa || 'N/A',
        noTes: s.noTes || '',
        nis: '',
        nisn: '', // Tidak wajib
        nik: cleanNik || undefined,
        kelas: targetKelas,
        lembaga: s.lembaga || '',
        asrama: details.asrama === 'ASRAMA' ? 'Asrama' : 'Non Asrama',
        tanggalLahir: details.tanggalLahir || undefined,
        tempatLahir: details.tempatLahir || undefined,
        jenisKelamin: details.jenisKelamin === 'Laki-laki' ? 'L' : (details.jenisKelamin === 'Perempuan' ? 'P' : undefined),
        namaAyah: details.namaOrangTua || undefined,
        hpOrtu: details.kontakOrtu || undefined,
        status: 'aktif'
      };
    });
    
    setLoading(true);
    setSpmbDialogOpen(false);
    try {
      await processBulkStudentsData(mappedData);
    } catch (err: any) {
      toast({ title: 'Gagal Impor', description: err.message || 'Terjadi kesalahan saat memproses data.', variant: 'destructive' });
    } finally {
      setLoading(false);
      refetchStudents();
    }
  };

  // ── HIJRAH SANTRI AKTIF ─────────────────────────────────────────────────────

  const handleFetchHijrahStudents = async () => {
    setFetchingHijrah(true);
    try {
      // 1. Trigger sync santri aktif dari Hijrah ke D1
      const syncResult = await syncHijrahApi.sync('students');

      // 2. Ambil hasilnya dari D1, filter per lembaga yang dipilih di card
      const params = hijrahCardLembaga !== 'ALL'
        ? { tingkat: hijrahCardLembaga, limit: 2000 }
        : { limit: 2000 };
      const data = await studentsApi.list(params);

      setHijrahStudentsList(data);
      setSelectedHijrahIds(new Set(data.map((s: any) => s.id)));
      // Set filter dialog sesuai pilihan card
      setHijrahFilterLembaga(hijrahCardLembaga);
      setHijrahDialogOpen(true);

      const added = syncResult.students?.added ?? 0;
      const updated = syncResult.students?.updated ?? 0;
      toast({
        title: 'Sync Santri Aktif Berhasil',
        description: `${added} santri baru ditambahkan, ${updated} santri diperbarui dari Hijrah.`,
      });
    } catch (err: any) {
      toast({
        title: 'Sync Gagal',
        description: err.message || 'Tidak dapat terhubung ke Hijrah API.',
        variant: 'destructive',
      });
    } finally {
      setFetchingHijrah(false);
    }
  };

  const handleImportSelectedHijrah = async () => {
    const selectedList = hijrahStudentsList.filter(s => selectedHijrahIds.has(s.id));
    if (selectedList.length === 0) {
      toast({ title: 'Pilih santri terlebih dahulu', variant: 'destructive' });
      return;
    }

    setImportingHijrah(true);
    setHijrahDialogOpen(false);
    try {
      // Gunakan bulkUpsert agar data terpilih terupdate jika sudah ada di D1
      const result = await studentsApi.bulkUpsert(
        selectedList.map((s: any) => ({
          id: s.id,
          nama: s.nama,
          nis: s.nis || '',
          nisn: s.nisn || '',
          nik: s.nik || '',
          kelas: s.kelas || '',
          tingkat: s.tingkat || '',
          status: s.status || 'Aktif',
          jenisKelamin: s.jenisKelamin || '',
          tanggalLahir: s.tanggalLahir || '',
          tempatLahir: s.tempatLahir || '',
          dormitory: s.dormitory || 'Non Asrama',
          namaAyah: s.namaAyah || '',
          namaIbu: s.namaIbu || '',
          hpOrtu: s.hpOrtu || '',
          alamat: s.alamat || '',
          totalHafalan: s.totalHafalan ?? 0,
          hijrah_id: s.hijrah_id || s.id,
        }))
      );
      toast({
        title: 'Berhasil Diperbarui',
        description: `${result.upserted} santri berhasil disimpan/diperbarui di database.`,
      });
      refetchStudents();
    } catch (err: any) {
      toast({
        title: 'Gagal Menyimpan',
        description: err.message || 'Terjadi kesalahan saat menyimpan data.',
        variant: 'destructive',
      });
    } finally {
      setImportingHijrah(false);
    }
  };

  // Filter santri aktif Hijrah
  const filteredHijrahStudents = hijrahStudentsList.filter(s => {
    const nama = String(s.nama || '').toLowerCase();
    const nis = String(s.nis || '').toLowerCase();
    const kelas = String(s.kelas || '').toLowerCase();
    const q = hijrahSearchQuery.toLowerCase();
    const matchSearch = !q || nama.includes(q) || nis.includes(q) || kelas.includes(q);
    const matchLembaga = hijrahFilterLembaga === 'ALL' || s.tingkat === hijrahFilterLembaga;
    const matchStatus = hijrahFilterStatus === 'ALL' || (s.status || 'Aktif') === hijrahFilterStatus;
    return matchSearch && matchLembaga && matchStatus;
  });

  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [selectedInstitutionForBulk, setSelectedInstitutionForBulk] = useState('MTA');
  const [pasteData, setPasteData] = useState('');

  const singleFormErrors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!singleForm.nama.trim()) e.nama = 'Nama lengkap wajib diisi.';
    if (!singleForm.nisn) e.nisn = 'NISN wajib diisi.';
    else if (singleForm.nisn.length !== 10) e.nisn = 'NISN harus 10 digit.';
    if (!singleForm.nik) e.nik = 'NIK wajib diisi.';
    else if (singleForm.nik.length !== 16) e.nik = 'NIK harus 16 digit.';
    if (!singleForm.kelas.trim()) e.kelas = 'Kelas wajib diisi.';
    if (!singleForm.lembaga) e.lembaga = 'Pilih lembaga santri.';
    return e;
  }, [singleForm]);

  const singleFilledCount = REQUIRED_SINGLE_FIELDS.filter(f => String(singleForm[f]).trim()).length;
  const singleProgress = Math.round((singleFilledCount / REQUIRED_SINGLE_FIELDS.length) * 100);
  const singleIsValid = Object.keys(singleFormErrors).length === 0;

  const filteredSpmbStudents = useMemo(() => {
    return spmbStudents.filter(s => {
      const details = s.data || {};
      const nama = String(details.namaSiswa || '').toLowerCase();
      const noTes = String(s.noTes || '').toLowerCase();
      const query = spmbSearchQuery.toLowerCase();
      
      const matchSearch = nama.includes(query) || noTes.includes(query);
      const matchLembaga = spmbFilterLembaga === 'ALL' || s.lembaga === spmbFilterLembaga;
      const matchLulus = !spmbFilterLulusOnly || s.kelulusan === 'LULUS';
      
      return matchSearch && matchLembaga && matchLulus;
    });
  }, [spmbStudents, spmbSearchQuery, spmbFilterLembaga, spmbFilterLulusOnly]);

  function updateSingleForm(field: string, value: string) {
    setSingleForm(f => ({ ...f, [field]: value }));
  }
  function touchSingleField(field: string) {
    setSingleFormTouched(t => ({ ...t, [field]: true }));
  }
  const singleFieldState = (field: keyof typeof singleForm): 'idle' | 'valid' | 'error' => {
    if (!singleFormTouched[field]) return 'idle';
    return singleFormErrors[field] ? 'error' : 'valid';
  };

  const getKelasOptions = (lembaga: string) => {
    switch (lembaga?.toUpperCase()) {
      case 'SDITA':
        return [
          '1A', '1B', '1C', '1D',
          '2A', '2B', '2C', '2D',
          '3A', '3B', '3C', '3D',
          '4A', '4B', '4C', '4D',
          '5A', '5B', '5C', '5D',
          '6A', '6B', '6C', '6D'
        ].map(val => ({ value: val, label: val }));
      case 'SMPITA':
        return [
          '7A', '7B', '7C', '7D',
          '8A', '8B', '8C', '8D',
          '9A', '9B', '9C', '9D'
        ].map(val => ({ value: val, label: val }));
      case 'SMAITA':
        return [
          '10A', '10B',
          '11A', '11B',
          '12A', '12B'
        ].map(val => ({ value: val, label: val }));
      case 'MTA':
        return [
          'MTA 1', 'MTA 2', 'MTA 3', 'MTA 4', 'MTA 5', 'MTA 6'
        ].map(val => ({ value: val, label: val }));
      default:
        return [];
    }
  };

  // Calculate string similarity (Levenshtein distance)
  const calculateSimilarity = (str1: string, str2: string): number => {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));
    for (let i = 0; i <= str1.length; i += 1) matrix[0][i] = i;
    for (let j = 1; j <= str2.length; j += 1) matrix[j][0] = j;
    for (let j = 1; j <= str2.length; j += 1) {
      for (let i = 1; i <= str1.length; i += 1) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + indicator,
        );
      }
    }
    return 1 - matrix[str2.length][str1.length] / Math.max(str1.length, str2.length);
  };

  const checkAndRemoveDuplicates = async () => {
    setLoading(true);
    try {
      if (allStudents.length === 0) {
        toast({
          title: 'Tidak Ada Data',
          description: 'Tidak ada data santri untuk diperiksa.',
          variant: 'default'
        });
        return;
      }
      
      const duplicates: any[] = [];
      const seen = new Map<string, any>();
      
      // Find duplicates by NIS
      allStudents.forEach(student => {
        const nisKey = student.nis?.toLowerCase().trim();
        if (!nisKey) return;
        
        if (seen.has(nisKey)) {
          duplicates.push({
            type: 'NIS',
            current: student,
            original: seen.get(nisKey),
            reason: 'NIS sama'
          });
        } else {
          seen.set(nisKey, student);
        }
      });
      
      // Find similar names with same NIS
      const nameSimilarDuplicates: any[] = [];
      allStudents.forEach(student => {
        allStudents.forEach(otherStudent => {
          if (student.id !== otherStudent.id && 
              student.nis === otherStudent.nis &&
              student.nama !== otherStudent.nama) {
            const similarity = calculateSimilarity(
              student.nama?.toLowerCase() || '', 
              otherStudent.nama?.toLowerCase() || ''
            );
            if (similarity > 0.8) {
              nameSimilarDuplicates.push({
                type: 'SIMILAR_NAME',
                current: student,
                original: otherStudent,
                reason: `Nama mirip (${Math.round(similarity * 100)}% similar)`
              });
            }
          }
        });
      });
      
      const allDuplicates = [...duplicates, ...nameSimilarDuplicates];
      
      if (allDuplicates.length === 0) {
        toast({
          title: 'Tidak Ada Duplikat',
          description: 'Tidak ditemukan data santri yang duplikat.',
          variant: 'default'
        });
        return;
      }
      
      // Remove duplicates via Worker API D1
      let removedCount = 0;
      
      for (const dup of allDuplicates) {
        await studentsApi.delete(dup.current.id);
        removedCount++;
      }
      
      toast({
        title: 'Duplikat Dihapus',
        description: `${removedCount} data duplikat berhasil dihapus dari database.`,
        variant: 'success'
      });
      
      console.log('Duplikat yang dihapus:', allDuplicates);
      refetchStudents();
      
    } catch (error) {
      console.error('Error removing duplicates:', error);
      toast({
        title: 'Gagal Menghapus Duplikat',
        description: 'Terjadi kesalahan saat menghapus data duplikat.',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSingleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Mark all required fields as touched for validation display
    setSingleFormTouched(Object.fromEntries(REQUIRED_SINGLE_FIELDS.map(f => [f, true])));
    if (!singleIsValid) {
      toast({ title: 'Data tidak lengkap', description: 'Lengkapi semua field yang wajib diisi.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      // === CEK DUPLIKAT TERPUSAT (menggunakan hook yang sudah berjalan real-time) ===
      const finalCheck = checkDuplicate(
        {
          nama: singleForm.nama,
          nis: singleForm.nis,
          nisn: singleForm.nisn,
          nik: singleForm.nik,
          namaAyah: singleForm.namaAyah,
          namaIbu: singleForm.namaIbu,
          hpOrtu: singleForm.hpOrtu,
          tanggalLahir: singleForm.tanggalLahir,
        },
        allStudents
      );

      if (finalCheck.isConfirmedDuplicate) {
        // Critical/warning → blok, minta user koreksi data
        const topMatch = finalCheck.matches.find(m => m.severity === 'critical' || m.severity === 'warning');
        toast({
          title: 'Data Terdeteksi Duplikat',
          description: topMatch?.reason || finalCheck.summary,
          variant: 'destructive',
        });
        setLoading(false);
        return;
      }

      if (finalCheck.hasDuplicate) {
        // Hanya info (nama sama, identitas beda) → tanya user
        const infoMatch = finalCheck.matches[0];
        const confirmed = await confirm({
          title: `Ditemukan santri dengan nama yang sama: "${infoMatch.matchedStudent.nama}"`,
          description: `(${infoMatch.matchedStudent.tingkat || '-'} kelas ${infoMatch.matchedStudent.kelas || '-'}). NIK/NISN/NIS berbeda — kemungkinan orang yang berbeda. Tetap simpan?`,
          confirmLabel: 'Tetap Simpan',
        });
        if (!confirmed) { setLoading(false); return; }
      }

      const databaseId = crypto.randomUUID();
      if (!databaseId) throw new Error('Gagal membuat ID data santri.');
      const idSantri = generateNextIdSantri({
        tingkat: singleForm.lembaga,
        kelas: singleForm.kelas,
        angkatan: singleForm.angkatan,
      }, allStudents);

      const studentPayload: any = {
        id: databaseId,
        id_santri: idSantri,
        nama: singleForm.nama,
        nis: singleForm.nis || null,
        nisn: singleForm.nisn || null,
        nik: singleForm.nik || null,
        jenisKelamin: singleForm.jenisKelamin || null,
        kelas: singleForm.kelas,
        tingkat: singleForm.lembaga,
        guruHalaqah: singleForm.guruHalaqah || null,
        dormitory: singleForm.statusAsrama,
        tempatLahir: singleForm.tempatLahir || null,
        tanggalLahir: singleForm.tanggalLahir || null,
        alamat: singleForm.alamat || null,
        namaAyah: singleForm.namaAyah || null,
        namaIbu: singleForm.namaIbu || null,
        hpOrtu: singleForm.hpOrtu || null,
        angkatan: singleForm.angkatan || null,
        points: 0,
        status: 'Aktif',
        createdAt: new Date().toISOString(),
      };

      // Simpan ke Cloudflare D1 sebagai primary source of truth
      await studentsApi.create(studentPayload);

      toast({ title: 'Santri berhasil ditambahkan', description: `${singleForm.nama} · ID ${studentPayload.id_santri}`, duration: 2000, variant: 'success' });
      addNotification(
        `Santri baru ditambahkan: ${singleForm.nama} (${singleForm.kelas} ${formatInstitution(singleForm.lembaga)})`,
        'success', `/students/${encodeURIComponent(singleForm.nama)}`
      );
      await notifyAdmins(
        `Santri baru: ${singleForm.nama} (${singleForm.kelas} ${formatInstitution(singleForm.lembaga)})`,
        'success',
        `/students/${encodeURIComponent(singleForm.nama)}`
      );
      setSingleForm(initialSingleForm);
      setSingleFormTouched({});
      refetchStudents();
    } catch (error) {
      console.error('Error adding single student:', error);
      toast({ title: 'Gagal menambahkan santri', description: 'Terjadi kesalahan saat menyimpan data.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    } else {
      setFile(null);
    }
  };

  const processBulkStudentsData = async (allData: any[]) => {
    let addedCount = 0;
    let updatedCount = 0;
    let errorCount = 0;
    let duplicateCount = 0;
    const errorMessages: string[] = [];
    const processedNIS = new Set<string>();
    const processedNames = new Set<string>();
    const akademikPendingOps: AkademikOp[] = [];
    const upsertBatch: any[] = [];

    // Pre-fetch tahun ajaran + rombel aktif dari Cloudflare D1 untuk auto-mapping kelas
    const yearsList = await akademikApi.listTahunAjaran();
    let activeYearId = '';
    yearsList.forEach(y => {
      if (y.isActive) activeYearId = y.id;
    });

    // Worker sudah menyaring rombel yang dihapus, jadi cukup filter tahun ajaran aktif
    const classroomsList: AkademikKelas[] = activeYearId
      ? await akademikApi.listKelas({ year: activeYearId })
      : [];

    const membersList: AkademikAnggotaKelas[] = activeYearId
      ? await akademikApi.listAnggota({ year: activeYearId, status: 'Aktif' })
      : [];

    // Pakai allStudents dari state (sudah dari D1) untuk pencocokan duplikat
    const existingStudentsData: any[] = allStudents.map((s: any) => ({ ...s }));
    const idGenerationStudents = [...existingStudentsData];

    const isFieldEmpty = (val: any) => {
      if (val === undefined || val === null) return true;
      const str = String(val).trim();
      return str === '' || str === '-' || str.toLowerCase() === 'null' || str.toLowerCase() === 'undefined';
    };

    const getMergedValue = (newVal: any, oldVal: any) => {
      return isFieldEmpty(newVal) ? (oldVal !== undefined ? oldVal : undefined) : newVal;
    };

    const mapStudentToClassroom = (studentId: string, studentName: string, kelas: string, tingkat: string) => {
      if (!activeYearId || classroomsList.length === 0) return;
      const matchedClass = classroomsList.find(c =>
        c.name.toLowerCase().trim() === kelas.toLowerCase().trim() &&
        (c.institutionId || '').toLowerCase().trim() === tingkat.toLowerCase().trim()
      );
      if (!matchedClass) return;

      const existingMember = membersList.find(m => m.studentId === studentId);
      const payload = {
        id: existingMember?.id || crypto.randomUUID(),
        studentId,
        studentName,
        classroomId: matchedClass.id,
        academicYearId: activeYearId,
        mutationStatus: 'Aktif',
        joinedAt: new Date().toISOString()
      };

      if (existingMember) {
        akademikPendingOps.push({ type: 'memberPatch', id: existingMember.id, patch: payload });
      } else {
        akademikPendingOps.push({ type: 'member', member: payload });
        // Hindari duplikat op bila baris lain memetakan santri yang sama
        membersList.push(payload);
      }
    };

    for (const row of allData) {
      try {
        const normRow: any = {};
        Object.keys(row).forEach(k => {
          normRow[k.trim().toLowerCase()] = row[k];
        });

        console.log('[Import Debug] normRow keys:', Object.keys(normRow), '| values:', normRow);

        let studentData: BulkImportStudentData | null = null;

        const nama = String(normRow['nama santri'] || normRow['nama lengkap'] || normRow['nama'] || normRow['name'] || '').trim();
        const nis = String(normRow['nis'] || normRow['nomor induk santri'] || '').trim();
        const idSantri = String(normRow['id santri'] || normRow['id_santri'] || normRow['idsantri'] || '').trim();
        const noTes = String(normRow['no tes'] || normRow['notes'] || normRow['nomor tes'] || normRow['no_tes'] || normRow['notespmb'] || '').trim();
        const nisn = String(normRow['nisn'] || normRow['nomor induk siswa nasional'] || '').trim();
        const nik = String(normRow['nik'] || normRow['nomor induk kependudukan'] || '').trim();
        const kelas = String(normRow['kelas'] || normRow['class'] || '').trim();
        const tingkat = String(normRow['lembaga'] || normRow['tingkat'] || normRow['unit'] || normRow['institution'] || '').trim();
        const dormitory = String(normRow['asrama'] || normRow['dorm'] || normRow['dormitory'] || 'Non Asrama').trim();
        const guruHalaqah = String(normRow['guru halaqah'] || normRow['guru'] || normRow['halaqah'] || '').trim();
        const tanggalLahir = String(normRow['tanggal lahir'] || normRow['tgl lahir'] || normRow['tanggallahir'] || normRow['birthdate'] || '').trim();
        const alamat = String(normRow['alamat'] || normRow['address'] || '').trim();
        const totalHafalanVal = parseFloat(normRow['total hafalan'] || normRow['hafalan'] || '0');
        const hasTargetJuz = normRow['target juz'] !== undefined || normRow['target'] !== undefined;
        const targetJuzVal = hasTargetJuz ? parseInt(normRow['target juz'] || normRow['target']) : NaN;
        const status = String(normRow['status'] || 'aktif').trim().toLowerCase();
        const jenisKelamin = String(normRow['jenis kelamin'] || normRow['jeniskelamin'] || normRow['jk'] || '').trim();
        const tempatLahir = String(normRow['tempat lahir'] || normRow['tempatlahir'] || '').trim();
        const namaAyah = String(normRow['nama ayah'] || normRow['namaayah'] || normRow['ayah'] || normRow['nama ayah/ibu'] || '').trim();
        const namaIbu = String(normRow['nama ibu'] || normRow['namaibu'] || normRow['ibu'] || '').trim();
        const hpOrtu = String(normRow['hp ortu'] || normRow['hportu'] || normRow['no hp ortu'] || normRow['kontak ortu'] || '').trim();
        const angkatan = String(normRow['angkatan'] || '').trim();

        console.log('[Import Debug] parsed → nama:', nama, '| kelas:', kelas, '| tingkat:', tingkat, '| nik:', nik);

        // Wajib: nama + kelas + tingkat
        if (!nama || !kelas || !tingkat) {
          errorCount++;
          console.warn(`[Import] Baris dilewati — nama:"${nama}" kelas:"${kelas}" tingkat:"${tingkat}"`);
          continue;
        }

        studentData = {
          nama,
          nis,
          kelas,
          tingkat,
          dormitory,
          totalHafalan: isNaN(totalHafalanVal) ? 0 : totalHafalanVal,
          status: ['aktif', 'non-aktif'].includes(status) ? status : 'aktif',
        };

        if (idSantri) studentData.id_santri = idSantri;
        if (hasTargetJuz && !isNaN(targetJuzVal)) studentData.targetJuz = targetJuzVal;
        if (noTes) studentData.noTes = noTes;
        if (nisn) studentData.nisn = nisn;
        if (nik) studentData.nik = nik;
        if (guruHalaqah) studentData.guruHalaqah = guruHalaqah;
        if (tanggalLahir) studentData.tanggalLahir = tanggalLahir;
        if (alamat) studentData.alamat = alamat;
        if (jenisKelamin) studentData.jenisKelamin = jenisKelamin;
        if (tempatLahir) studentData.tempatLahir = tempatLahir;
        if (namaAyah) studentData.namaAyah = namaAyah;
        if (namaIbu) studentData.namaIbu = namaIbu;
        if (hpOrtu) studentData.hpOrtu = hpOrtu;
        if (angkatan) studentData.angkatan = angkatan;

        const nisKey = (studentData.nis || studentData.noTes || studentData.nik || studentData.nama).toLowerCase().trim();
        const nameKey = studentData.nama.toLowerCase().trim();
        const combinedKey = `${nameKey}|${nisKey}`;

        // Cegah duplikat dalam satu batch saja
        if (processedNIS.has(nisKey) || processedNames.has(combinedKey)) {
          duplicateCount++;
          continue;
        }

        processedNIS.add(nisKey);
        processedNames.add(combinedKey);

        // Cari data existing di cache RTDB (fleksibel lintas tingkat asal):
        let matchedStudent: any = null;

        // 1. Cari by NIK
        if (studentData.nik) {
          const cleanNik = String(studentData.nik).replace(/'/g, '').trim();
          matchedStudent = existingStudentsData.find(s => {
            const sNik = String(s.nik || '').replace(/'/g, '').trim();
            return sNik && sNik === cleanNik;
          });
        }

        // 2. Cari by NISN
        if (!matchedStudent && studentData.nisn) {
          matchedStudent = existingStudentsData.find(s =>
            s.nisn && String(s.nisn).trim() === String(studentData.nisn).trim()
          );
        }

        // 3. Cari by NIS
        if (!matchedStudent && studentData.nis) {
          matchedStudent = existingStudentsData.find(s =>
            s.nis && String(s.nis).trim() === String(studentData.nis).trim()
          );
        }

        // 4. Cari by Nama (fallback case-insensitive: WAJIB verifikasi lembaga agar tidak menimpa santri beda jenjang)
        if (!matchedStudent) {
          matchedStudent = existingStudentsData.find(s => {
            if (!(s.nama && s.nama.toLowerCase().trim() === nameKey)) return false;
            // Jika ada NIK di kedua pihak dan beda, berarti orang yang berbeda
            if (studentData.nik && s.nik && String(studentData.nik).trim() !== String(s.nik).trim()) return false;
            // Jika ada NISN di kedua pihak dan beda, berarti orang yang berbeda
            if (studentData.nisn && s.nisn && String(studentData.nisn).trim() !== String(s.nisn).trim()) return false;
            // Jika ada NIS di kedua pihak dan beda, berarti orang yang berbeda
            if (studentData.nis && s.nis && String(studentData.nis).trim() !== String(s.nis).trim()) return false;
            // Jika ada nama ayah di kedua pihak dan beda, kemungkinan besar orang berbeda
            if (studentData.namaAyah && s.namaAyah && studentData.namaAyah.toLowerCase().trim() !== s.namaAyah.toLowerCase().trim()) return false;
            
            // PENTING: Jika tingkat / lembaga berbeda (misal SDITA vs SMPITA), JANGAN dianggap orang yang sama!
            const incomingInst = formatInstitution(studentData.tingkat || (studentData as any).lembaga || '');
            const existingInst = formatInstitution(s.tingkat || s.institution || '');
            if (incomingInst && existingInst && incomingInst !== existingInst) return false;
            
            return true;
          });
        }

        if (matchedStudent) {
          // UPDATE santri yang sudah ada
          const docId = matchedStudent.id;

          // Proteksi kelas & tingkat: Jangan timpa kelas aktif santri eksisting dengan 'Calon...'
          const existingKelas = String(matchedStudent.kelas || '').trim();
          const existingTingkat = String(matchedStudent.tingkat || matchedStudent.institution || '').trim();

          const isExistingActiveClass = existingKelas !== '' && !existingKelas.toLowerCase().includes('calon');
          const isIncomingCalonClass = String(studentData.kelas || '').toLowerCase().includes('calon');

          const targetKelas = (isExistingActiveClass && isIncomingCalonClass) 
            ? existingKelas 
            : getMergedValue(studentData.kelas, existingKelas);

          const targetTingkat = (existingTingkat && isIncomingCalonClass)
            ? existingTingkat
            : getMergedValue(studentData.tingkat, existingTingkat);

          // Merge fields: pertahankan nilai lama jika kolom excel kosong/tidak ada
          const finalData: any = {
            id: docId,
            nama: studentData.nama,
            kelas: targetKelas,
            lembaga: targetTingkat,
            tingkat: targetTingkat,
            institution: targetTingkat,
            nis: getMergedValue(studentData.nis, matchedStudent.nis),
            nisn: getMergedValue(studentData.nisn, matchedStudent.nisn),
            nik: getMergedValue(studentData.nik, matchedStudent.nik),
            noTes: getMergedValue(studentData.noTes, matchedStudent.noTes),
            jenisKelamin: getMergedValue(studentData.jenisKelamin, matchedStudent.jenisKelamin),
            tanggalLahir: getMergedValue(studentData.tanggalLahir, matchedStudent.tanggalLahir),
            tempatLahir: getMergedValue(studentData.tempatLahir, matchedStudent.tempatLahir),
            alamat: getMergedValue(studentData.alamat, matchedStudent.alamat),
            namaAyah: getMergedValue(studentData.namaAyah, matchedStudent.namaAyah),
            namaIbu: getMergedValue(studentData.namaIbu, matchedStudent.namaIbu),
            hpOrtu: getMergedValue(studentData.hpOrtu, matchedStudent.hpOrtu),
            angkatan: getMergedValue(studentData.angkatan, matchedStudent.angkatan),
            guruHalaqah: getMergedValue(studentData.guruHalaqah, matchedStudent.guruHalaqah),
            // Khusus asrama, jangan reset ke "Non Asrama" jika di db sudah ada asrama tertentu
            dormitory: (studentData.dormitory === 'Non Asrama' && matchedStudent.dormitory && matchedStudent.dormitory !== 'Non Asrama')
              ? matchedStudent.dormitory
              : studentData.dormitory,
            status: getMergedValue(studentData.status, matchedStudent.status) || 'aktif',
            totalHafalan: matchedStudent.totalHafalan !== undefined ? matchedStudent.totalHafalan : (studentData.totalHafalan || 0),
            targetJuz: matchedStudent.targetJuz !== undefined ? matchedStudent.targetJuz : studentData.targetJuz,
            updatedAt: new Date().toISOString(),
          };

          // Hapus field undefined sebelum kirim ke D1
          Object.keys(finalData).forEach(key => {
            if (finalData[key] === undefined) delete finalData[key];
          });

          upsertBatch.push(finalData);

          const sNama = finalData.nama;
          const sKelas = finalData.kelas;
          const sTingkat = finalData.tingkat;

          mapStudentToClassroom(docId, sNama, sKelas, sTingkat);

          updatedCount++;
        } else {
          // TAMBAH santri baru
          const canonicalLembaga = formatInstitution(studentData.tingkat || (studentData as any).lembaga || '');
          const importedIdSantri = String(studentData.id_santri || '').trim();
          if (importedIdSantri && !isValidIdSantri(importedIdSantri)) {
            throw new Error(`Format ID Santri tidak valid: ${importedIdSantri}`);
          }
          if (importedIdSantri && idGenerationStudents.some(s => s.id_santri === importedIdSantri)) {
            throw new Error(`ID Santri sudah digunakan: ${importedIdSantri}`);
          }
          const idSantri = importedIdSantri || generateNextIdSantri(studentData, idGenerationStudents);
          const databaseId = crypto.randomUUID();
          if (!databaseId) throw new Error('Gagal membuat ID data santri.');
          const finalData: any = {
            ...studentData,
            id: databaseId,
            id_santri: idSantri,
            lembaga: canonicalLembaga,
            tingkat: canonicalLembaga,
            institution: canonicalLembaga,
            points: 0,
            status: studentData.status || 'aktif',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          // Hapus field undefined
          Object.keys(finalData).forEach(key => {
            if (finalData[key] === undefined) delete finalData[key];
          });

          upsertBatch.push(finalData);
          idGenerationStudents.push(finalData);

          const sNama = finalData.nama;
          const sKelas = finalData.kelas;
          const sTingkat = finalData.tingkat;

          // ID sudah diketahui sejak awal (client-generated), jadi mapping rombel langsung dibuat
          mapStudentToClassroom(databaseId, sNama, sKelas, sTingkat);

          addedCount++;
        }
      } catch (rowError: any) {
        errorCount++;
        const msg = rowError?.message || String(rowError);
        errorMessages.push(`Error baris: ${msg}`);
        console.error('[Import Error] Baris gagal:', row, rowError);
      }
    }

    // Kirim semua data ke Cloudflare D1 via bulkUpsert
    if (upsertBatch.length > 0) {
      await studentsApi.bulkUpsert(upsertBatch);
    }

    // Simpan seluruh mapping rombel sekali jalan ke Cloudflare D1 (transaksi)
    refetchStudents();
    if (akademikPendingOps.length > 0) {
      try {
        await akademikApi.ops(akademikPendingOps);
      } catch (mapErr) {
        console.error('[Import] Gagal menyimpan mapping rombel:', mapErr);
        errorMessages.push(`Mapping rombel gagal disimpan: ${(mapErr as Error)?.message || mapErr}`);
        errorCount++;
      }
    }

    let description = `${addedCount} santri ditambahkan, ${updatedCount} diperbarui`;
    if (duplicateCount > 0) {
      description += `, ${duplicateCount} duplikat dilewati`;
    }
    if (errorCount > 0) {
      description += `, ${errorCount} error`;
    }
    
    toast({
      title: 'Impor Selesai',
      description: description + '.',
      duration: 5000,
      variant: 'success'
    });

    if (errorMessages.length > 0) {
      console.warn("Detail kesalahan impor:", errorMessages);
      toast({
        title: 'Ada Kesalahan Impor',
        description: `Beberapa baris dilewati. Periksa konsol browser untuk detail.`,
        variant: 'destructive',
        duration: 7000,
      });
    }
    refetchStudents();
  };

  const handleBulkImport = async () => {
    if (!file) {
      toast({ title: 'Pilih file terlebih dahulu', variant: 'destructive' });
      return;
    }

    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        let allData: any[] = [];

        workbook.SheetNames.forEach(sheetName => {
          const ws = workbook.Sheets[sheetName];
          const sheetData = XLSX.utils.sheet_to_json(ws) as any[];
          allData = [...allData, ...sheetData];
        });

        if (allData.length === 0) {
          toast({ title: 'File Kosong', description: 'Tidak ditemukan data di dalam file Excel.', variant: 'warning' });
          setLoading(false);
          return;
        }

        await processBulkStudentsData(allData);
        setFile(null);
      } catch (error) {
        console.error("Error during bulk import:", error);
        toast({ title: 'Impor Gagal', description: 'Terjadi kesalahan saat memproses file.', variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handlePasteImport = async () => {
    if (!pasteData.trim()) {
      toast({ title: 'Masukkan data tempel terlebih dahulu', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const lines = pasteData.trim().split('\n');
      if (lines.length === 0) {
        toast({ title: 'Data kosong', description: 'Tidak ada baris yang bisa dibaca.', variant: 'destructive' });
        setLoading(false);
        return;
      }

      const firstLineCols = lines[0].split('\t').map(c => c.trim().toLowerCase());
      const hasHeaders = firstLineCols.some(c => 
        c.includes('nama') || c.includes('nisn') || c.includes('nis') || c.includes('nik') || c.includes('kelas') || c.includes('lembaga')
      );

      let headers: string[] = [];
      let startIdx = 0;
      if (hasHeaders) {
        headers = firstLineCols;
        startIdx = 1;
      } else {
        headers = ['nama santri', 'nisn', 'nis', 'nik', 'kelas', 'lembaga', 'asrama', 'guru halaqah'];
        startIdx = 0;
      }

      const allData: any[] = [];
      for (let i = startIdx; i < lines.length; i++) {
        const cols = lines[i].split('\t');
        if (cols.length === 1 && cols[0] === '') continue; // Skip empty lines
        const rowObj: any = {};
        headers.forEach((header, colIdx) => {
          rowObj[header] = cols[colIdx] !== undefined ? cols[colIdx].trim() : '';
        });
        allData.push(rowObj);
      }

      if (allData.length === 0) {
        toast({ title: 'Data kosong', description: 'Tidak ada baris data yang valid.', variant: 'destructive' });
        setLoading(false);
        return;
      }

      await processBulkStudentsData(allData);
      setPasteData('');
    } catch (error) {
      console.error("Error during paste import:", error);
      toast({ title: 'Impor Gagal', description: 'Terjadi kesalahan saat memproses data clipboard.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6">

      {/* Tombol Kembali */}
      <div className="flex items-center">
        <Link
          to="/students"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors bg-white dark:bg-slate-900 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md"
        >
          <ArrowLeft size={14} />
          <span>Kembali ke Database Santri</span>
        </Link>
      </div>

      {/* Grid Layout: Kiri form, Kanan side tools (Import & Duplicate & Rules) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Form Tambah Santri Baru */}
        <div className="lg:col-span-2 space-y-6">
          <form
            onSubmit={handleSingleStudentSubmit}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-5 flex items-center justify-between" style={{ background: '#0A1628' }}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'rgba(212,175,55,0.15)' }}>
                  <UserPlus size={18} color="#D4AF37" />
                </div>
                <div>
                  <h3 className="text-white text-base font-semibold leading-tight">Tambah Santri Baru</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Input manual — pastikan NISN & NIK sesuai dokumen resmi</p>
                </div>
              </div>
              <div className="hidden sm:flex flex-col items-end gap-1">
                <span className="text-xs text-slate-400">{singleFilledCount}/{REQUIRED_SINGLE_FIELDS.length} wajib terisi</span>
                <div className="w-24 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-300" style={{ width: `${singleProgress}%`, background: '#D4AF37' }} />
                </div>
              </div>
            </div>

            <div className="p-6 space-y-7">
              {/* IDENTITAS */}
              <SFormSection title="Identitas santri" icon={<Fingerprint size={14} />}>
                <SFieldFull>
                  <SFormLabel required>Nama lengkap</SFormLabel>
                  <STextInput
                    id="sf-nama" placeholder="Contoh: Ahmad Fauzan Ramadhan"
                    value={singleForm.nama}
                    onChange={v => updateSingleForm('nama', v)}
                    onBlur={() => touchSingleField('nama')}
                    state={singleFieldState('nama')} error={singleFormErrors.nama}
                    icon={<UserPlus size={15} />}
                  />
                </SFieldFull>

                {/* PERINGATAN DUPLIKAT REAL-TIME */}
                {duplicateResult.hasDuplicate && (
                  <SFieldFull>
                    <DuplicateWarning result={duplicateResult} />
                  </SFieldFull>
                )}
                <SField>
                  <SFormLabel required hint="10 digit, untuk barcode">NISN</SFormLabel>
                  <STextInput
                    id="sf-nisn" placeholder="10 digit angka" inputMode="numeric"
                    value={singleForm.nisn}
                    onChange={v => updateSingleForm('nisn', digitsOnly(v).slice(0, 10))}
                    onBlur={() => touchSingleField('nisn')}
                    state={singleFieldState('nisn')} error={singleFormErrors.nisn}
                    icon={<Hash size={15} />} counter={`${singleForm.nisn.length}/10`}
                  />
                </SField>
                <SField>
                  <SFormLabel required hint="16 digit sesuai KTP/KK">NIK</SFormLabel>
                  <STextInput
                    id="sf-nik" placeholder="16 digit angka" inputMode="numeric"
                    value={singleForm.nik}
                    onChange={v => updateSingleForm('nik', digitsOnly(v).slice(0, 16))}
                    onBlur={() => touchSingleField('nik')}
                    state={singleFieldState('nik')} error={singleFormErrors.nik}
                    icon={<CreditCard size={15} />} counter={`${singleForm.nik.length}/16`}
                  />
                </SField>
                <SField>
                  <SFormLabel hint="opsional">Jenis Kelamin</SFormLabel>
                  <SSelectInput
                    id="sf-jk"
                    value={singleForm.jenisKelamin}
                    onChange={v => updateSingleForm('jenisKelamin', v)}
                    options={[
                      { value: 'L', label: 'L (Laki-laki)' },
                      { value: 'P', label: 'P (Perempuan)' }
                    ]}
                    placeholder="Pilih jenis kelamin"
                    icon={<Users size={15} />}
                  />
                </SField>
                <SField>
                  <SFormLabel hint="opsional">Tempat Lahir</SFormLabel>
                  <STextInput
                    id="sf-tempat-lahir" placeholder="Contoh: Jakarta"
                    value={singleForm.tempatLahir}
                    onChange={v => updateSingleForm('tempatLahir', v)}
                    icon={<Home size={15} />}
                  />
                </SField>
                <SField>
                  <SFormLabel hint="opsional">Tanggal Lahir</SFormLabel>
                  <div className="relative">
                    <input
                      type="date"
                      value={singleForm.tanggalLahir}
                      onChange={e => updateSingleForm('tanggalLahir', e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-800 outline-none transition-colors focus:bg-white focus:ring-2 focus:ring-emerald-100 cursor-pointer"
                    />
                  </div>
                </SField>
                <SFieldFull>
                  <SFormLabel hint="opsional">Alamat Rumah</SFormLabel>
                  <STextarea
                    id="sf-alamat" placeholder="Alamat lengkap RT/RW, Kecamatan, Kota/Kabupaten..."
                    value={singleForm.alamat}
                    onChange={v => updateSingleForm('alamat', v)}
                  />
                </SFieldFull>
              </SFormSection>

              {/* AKADEMIK */}
              <SFormSection title="Data akademik" icon={<GraduationCap size={14} />}>
                <SField>
                  <SFormLabel hint="opsional, internal pesantren">NIS</SFormLabel>
                  <STextInput
                    id="sf-nis" placeholder="Nomor induk internal"
                    value={singleForm.nis}
                    onChange={v => updateSingleForm('nis', v)}
                    icon={<Hash size={15} />}
                  />
                </SField>
                <SField>
                  <SFormLabel required>Kelas</SFormLabel>
                  {singleForm.lembaga ? (
                    <SSelectInput
                      id="sf-kelas"
                      value={singleForm.kelas}
                      onChange={v => updateSingleForm('kelas', v)}
                      onBlur={() => touchSingleField('kelas')}
                      state={singleFieldState('kelas')} error={singleFormErrors.kelas}
                      options={getKelasOptions(singleForm.lembaga)} 
                      icon={<Users size={15} />}
                      placeholder={`Pilih kelas ${singleForm.lembaga}`}
                    />
                  ) : (
                    <STextInput
                      id="sf-kelas" placeholder="Pilih lembaga terlebih dahulu"
                      value={singleForm.kelas}
                      onChange={() => {}}
                      onBlur={() => touchSingleField('kelas')}
                      state={singleFieldState('kelas')} error={singleFormErrors.kelas}
                      icon={<Users size={15} />}
                      disabled={true}
                    />
                  )}
                </SField>
                <SField>
                  <SFormLabel required>Lembaga</SFormLabel>
                  <SSelectInput
                    id="sf-lembaga"
                    value={singleForm.lembaga}
                    onChange={v => updateSingleForm('lembaga', v)}
                    onBlur={() => touchSingleField('lembaga')}
                    state={singleFieldState('lembaga')} error={singleFormErrors.lembaga}
                    options={LEMBAGA_OPTIONS} icon={<Building2 size={15} />}
                    placeholder="Pilih lembaga"
                  />
                </SField>
                <SField>
                  <SFormLabel hint="opsional, tahun masuk">Angkatan</SFormLabel>
                  <STextInput
                    id="sf-angkatan" placeholder="Contoh: 2024" inputMode="numeric"
                    value={singleForm.angkatan}
                    onChange={v => updateSingleForm('angkatan', digitsOnly(v).slice(0, 4))}
                    icon={<Calendar size={15} />}
                  />
                </SField>
              </SFormSection>

              {/* ORANG TUA */}
              <SFormSection title="Orang Tua & Kontak" icon={<Users size={14} />}>
                <SField>
                  <SFormLabel hint="opsional">Nama Ayah</SFormLabel>
                  <STextInput
                    id="sf-ayah" placeholder="Nama ayah kandung"
                    value={singleForm.namaAyah}
                    onChange={v => updateSingleForm('namaAyah', v)}
                    icon={<User size={15} />}
                  />
                </SField>
                <SField>
                  <SFormLabel hint="opsional">Nama Ibu</SFormLabel>
                  <STextInput
                    id="sf-ibu" placeholder="Nama ibu kandung"
                    value={singleForm.namaIbu}
                    onChange={v => updateSingleForm('namaIbu', v)}
                    icon={<User size={15} />}
                  />
                </SField>
                <SFieldFull>
                  <SFormLabel hint="opsional, untuk WhatsApp">No. HP Orang Tua</SFormLabel>
                  <STextInput
                    id="sf-hp" placeholder="Contoh: 0812xxxxxxxx" inputMode="tel"
                    value={singleForm.hpOrtu}
                    onChange={v => updateSingleForm('hpOrtu', digitsOnly(v))}
                    icon={<Users size={15} />}
                  />
                </SFieldFull>
              </SFormSection>

              {/* PENEMPATAN */}
              <SFormSection title="Penempatan" icon={<Home size={14} />}>
                <SFieldFull>
                  <SFormLabel>Status asrama</SFormLabel>
                  <div className="grid grid-cols-2 gap-2 mt-1.5">
                    {['Non Asrama', 'Asrama'].map(opt => (
                      <button
                        type="button" key={opt}
                        onClick={() => updateSingleForm('statusAsrama', opt)}
                        className={`h-10 rounded-lg border text-sm font-medium transition-colors ${
                          singleForm.statusAsrama === opt
                            ? 'text-white border-transparent'
                            : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                        }`}
                        style={singleForm.statusAsrama === opt ? { background: '#1B7A5C' } : undefined}
                      >{opt}</button>
                    ))}
                  </div>
                </SFieldFull>
                <SFieldFull>
                  <SFormLabel hint="opsional, bisa ditentukan menyusul">Guru halaqah</SFormLabel>
                  <STextInput
                    id="sf-guru" placeholder="Nama guru halaqah"
                    value={singleForm.guruHalaqah}
                    onChange={v => updateSingleForm('guruHalaqah', v)}
                    icon={<Users size={15} />}
                  />
                </SFieldFull>
              </SFormSection>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50">
              <p className="text-xs text-slate-400">
                {singleIsValid ? 'Semua data wajib sudah lengkap.' : `${Object.keys(singleFormErrors).length} field belum valid.`}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setSingleForm(initialSingleForm); setSingleFormTouched({}); }}
                  className="px-4 h-9 rounded-lg text-sm font-medium text-slate-500 hover:bg-slate-100 transition-colors"
                >Batal</button>
                <button
                  type="submit" disabled={loading}
                  className="px-5 h-9 rounded-lg text-sm font-semibold text-white flex items-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-60"
                  style={{ background: '#1B7A5C' }}
                >
                  <UserPlus size={15} />
                  {loading ? 'Menyimpan...' : 'Tambah santri'}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Right Column: Side tools */}
        <div className="space-y-6">
          {/* Card Integrasi Hijrah API */}
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm border-blue-100 bg-blue-50/10 dark:bg-blue-950/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2 text-blue-800 dark:text-blue-200">
                <Database size={18} className="text-blue-600" />
                Integrasi Hijrah API
              </CardTitle>
              <CardDescription className="text-xs">
                Sinkronkan data santri dari Hijrah API ke database.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button 
                onClick={handleFetchSpmb}
                disabled={fetchingSpmb}
                className="w-full text-xs h-9 rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white"
              >
                <ArrowRightLeft className="mr-2 h-4 w-4" />
                {fetchingSpmb ? 'Menghubungkan...' : 'Calon Santri (SPMB)'}
              </Button>

              {/* Divider */}
              <div className="flex items-center gap-2 py-1">
                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                <span className="text-[10px] text-slate-400 font-medium">Santri Aktif</span>
                <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
              </div>

              {/* Dropdown pilih lembaga */}
              <select
                value={hijrahCardLembaga}
                onChange={e => setHijrahCardLembaga(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-200 cursor-pointer"
              >
                <option value="ALL">Semua Lembaga</option>
                <option value="SDITA">SDITA</option>
                <option value="SMPITA">SMPITA</option>
                <option value="SMAITA">SMAITA</option>
                <option value="MTA">MTA</option>
              </select>

              <Button
                onClick={handleFetchHijrahStudents}
                disabled={fetchingHijrah || importingHijrah}
                className="w-full text-xs h-9 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Users className="mr-2 h-4 w-4" />
                {fetchingHijrah
                  ? 'Mengambil data...'
                  : importingHijrah
                  ? 'Menyimpan...'
                  : `Tampilkan Santri${hijrahCardLembaga !== 'ALL' ? ` ${hijrahCardLembaga}` : ' Aktif'}`}
              </Button>
            </CardContent>
          </Card>

          {/* Card Impor Massal */}
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                <Upload size={18} className="text-emerald-600" />
                Impor Santri Massal
              </CardTitle>
              <CardDescription className="text-xs">
                Unggah data santri sekaligus melalui file Excel (.xlsx, .xls)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="file-upload" className="text-xs font-semibold text-slate-650 dark:text-slate-350">File Excel</Label>
                <Input id="file-upload" type="file" accept=".xlsx,.xls" onChange={handleFileChange} className="text-xs rounded-xl h-9 file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-250 cursor-pointer" />
              </div>
              <Button onClick={handleBulkImport} disabled={loading || !file} className="w-full text-xs h-9 rounded-xl font-bold bg-[#1B7A5C] hover:bg-[#155e47] text-white">
                <Upload className="mr-2 h-4 w-4" />
                {loading ? 'Mengimpor...' : 'Impor Data'}
              </Button>
            </CardContent>
          </Card>

          {/* Card Tempel Data Massal */}
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                <Users size={18} className="text-purple-650" />
                Tempel Data Massal
              </CardTitle>
              <CardDescription className="text-xs">
                Salin baris-baris data dari Excel/Google Sheets Anda lalu tempel di bawah.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="paste-data" className="text-xs font-semibold text-slate-650 dark:text-slate-350">Clipboard Data (Tab-Separated)</Label>
                <Textarea 
                  id="paste-data"
                  value={pasteData}
                  onChange={(e) => setPasteData(e.target.value)}
                  placeholder="Tempel baris spreadsheet di sini..."
                  className="h-24 font-mono text-[11px] border-slate-200 rounded-xl p-3 bg-slate-50/50 focus:bg-white resize-y"
                />
              </div>
              <Button onClick={handlePasteImport} disabled={loading || !pasteData.trim()} className="w-full text-xs h-9 rounded-xl font-bold bg-purple-600 hover:bg-purple-700 text-white">
                <Users className="mr-2 h-4 w-4" />
                {loading ? 'Mengimpor...' : 'Proses Data Tempel'}
              </Button>
            </CardContent>
          </Card>

          {/* Card Deteksi Duplikat */}
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                <AlertCircle size={18} className="text-red-650" />
                Manajemen Duplikat
              </CardTitle>
              <CardDescription className="text-xs">
                Scan data duplikat untuk menjaga konsistensi database santri.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={checkAndRemoveDuplicates} 
                disabled={loading}
                variant="outline"
                className="w-full text-xs h-9 rounded-xl font-bold border-red-200 hover:bg-red-50 dark:hover:bg-red-950/20 text-red-700 bg-red-50/50 dark:bg-red-950/10"
              >
                <AlertCircle className="mr-2 h-4 w-4" />
                {loading ? 'Memproses...' : 'Cek & Hapus Duplikat'}
              </Button>
            </CardContent>
          </Card>

          {/* Card Petunjuk Format */}
          <Card className="rounded-2xl border-slate-200 dark:border-slate-800 shadow-sm bg-slate-50/50 dark:bg-slate-900/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-bold flex items-center gap-1.5 text-slate-800 dark:text-white">
                <AlertCircle size={15} className="text-slate-650" />
                Format Kolom Excel
              </CardTitle>
            </CardHeader>
            <CardContent className="text-[11px] text-slate-600 dark:text-slate-400 space-y-3.5 leading-relaxed">
              <div>
                <span className="font-semibold text-slate-700 dark:text-slate-350">Baris pertama wajib berisi header kolom berikut (urutan bebas):</span>
                <div className="bg-slate-100 dark:bg-slate-800 p-2 rounded-lg font-mono text-[9px] mt-1 overflow-x-auto select-all leading-normal">
                  Nama Santri | NISN | NIS | NIK | Kelas | Lembaga | Asrama | Guru Halaqah | Tanggal Lahir | Alamat | Total Hafalan | Target Juz | Status
                </div>
              </div>
              <ul className="list-disc pl-4 space-y-1.5">
                <li><strong>Wajib diisi:</strong> Nama Santri, NISN, Kelas, Lembaga.</li>
                <li><strong>Lembaga:</strong> SMPITA, SMAITA, MTA, atau SDITA.</li>
                <li><strong>Hafalan & Target:</strong> Menggunakan angka desimal/bulat (misal: 3.5 juz, target 30 juz).</li>
                <li><strong>Metode:</strong> Menggunakan pencocokan NISN. Jika NISN sudah ada di sistem, data akan diperbarui (update).</li>
              </ul>
            </CardContent>
          </Card>
        </div>

      </div>

      {/* Dialog Integrasi Hijrah API */}
      <Dialog open={spmbDialogOpen} onOpenChange={setSpmbDialogOpen}>
        <DialogContent className="max-w-4xl w-[95vw] md:w-full h-auto max-h-[90vh] flex flex-col p-6 rounded-2xl">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold flex items-center gap-2 text-slate-800">
              <Database size={20} className="text-blue-600" />
              Sinkronisasi Calon Santri dari Hijrah API
            </DialogTitle>
          </DialogHeader>

          {/* Filter & Pencarian */}
          <div className="py-4 grid grid-cols-1 md:grid-cols-3 gap-3 border-b border-slate-100">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama atau No. Tes..."
                value={spmbSearchQuery}
                onChange={e => setSpmbSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-xs outline-none focus:ring-2 focus:ring-blue-100 bg-slate-50 focus:bg-white"
              />
            </div>
            <div>
              <select
                value={spmbFilterLembaga}
                onChange={e => setSpmbFilterLembaga(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs outline-none focus:ring-2 focus:ring-blue-100 bg-slate-50 cursor-pointer"
              >
                <option value="ALL">Semua Lembaga</option>
                <option value="SDITA">SDITA</option>
                <option value="SMPITA">SMPITA</option>
                <option value="SMAITA">SMAITA</option>
                <option value="MTA">MTA</option>
              </select>
            </div>
            <div className="flex items-center gap-2 pl-1">
              <input
                type="checkbox"
                id="spmb-filter-lulus"
                checked={spmbFilterLulusOnly}
                onChange={e => setSpmbFilterLulusOnly(e.target.checked)}
                className="h-4 w-4 text-blue-600 rounded border-slate-300 focus:ring-blue-100 cursor-pointer"
              />
              <label htmlFor="spmb-filter-lulus" className="text-xs font-medium text-slate-650 cursor-pointer select-none">
                Hanya tampilkan status LULUS
              </label>
            </div>
          </div>

          {/* Daftar Calon Santri */}
          <div className="flex-1 overflow-y-auto py-4 max-h-[60vh]">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400">
                  <th className="pb-2 w-12 text-center">
                    <div className="flex items-center justify-center">
                      <Checkbox
                        checked={filteredSpmbStudents.length > 0 && filteredSpmbStudents.every(s => selectedSpmbIds.has(s.id))}
                        onCheckedChange={checked => {
                          const next = new Set(selectedSpmbIds);
                          if (checked) {
                            filteredSpmbStudents.forEach(s => next.add(s.id));
                          } else {
                            filteredSpmbStudents.forEach(s => next.delete(s.id));
                          }
                          setSelectedSpmbIds(next);
                        }}
                      />
                    </div>
                  </th>
                  <th className="pb-2">No. Tes</th>
                  <th className="pb-2">Nama Lengkap</th>
                  <th className="pb-2">Lembaga</th>
                  <th className="pb-2">JK</th>
                  <th className="pb-2">Kontak Ortu</th>
                  <th className="pb-2 text-center">Kelulusan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-xs">
                {filteredSpmbStudents.length > 0 ? (
                  filteredSpmbStudents.map(s => {
                    const details = s.data || {};
                    const isChecked = selectedSpmbIds.has(s.id);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-2.5 text-center">
                          <div className="flex items-center justify-center">
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={checked => {
                                const next = new Set(selectedSpmbIds);
                                if (checked) {
                                  next.add(s.id);
                                } else {
                                  next.delete(s.id);
                                }
                                setSelectedSpmbIds(next);
                              }}
                            />
                          </div>
                        </td>
                        <td className="py-2.5 font-mono font-medium text-slate-700">{s.noTes}</td>
                        <td className="py-2.5 font-semibold text-slate-800">{details.namaSiswa || 'N/A'}</td>
                        <td className="py-2.5 text-slate-500">{s.lembagaName || s.lembaga}</td>
                        <td className="py-2.5 text-slate-500">{details.jenisKelamin === 'Laki-laki' ? 'L' : (details.jenisKelamin === 'Perempuan' ? 'P' : '-')}</td>
                        <td className="py-2.5 text-slate-500 font-mono">{details.kontakOrtu || '-'}</td>
                        <td className="py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            details.masaPerbaikanAt && s.kelulusan !== 'LULUS'
                              ? 'bg-sky-100 text-sky-800'
                              : s.kelulusan === 'LULUS'
                              ? 'bg-emerald-100 text-emerald-800'
                              : s.kelulusan === 'CADANGAN'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}>
                            {details.masaPerbaikanAt && s.kelulusan !== 'LULUS' ? 'Masa Perbaikan' : (s.kelulusan || 'BELUM DIUJI')}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Tidak ditemukan data calon santri yang sesuai filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>



          {/* Footer */}
          <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-400 self-center">
              Terpilih: <strong>{selectedSpmbIds.size}</strong> santri
            </span>
            <div className="flex gap-2">
              <DialogClose asChild>
                <Button variant="outline" className="h-9 text-xs rounded-xl font-medium">
                  Batal
                </Button>
              </DialogClose>
              <Button
                onClick={handleImportSelectedSpmb}
                disabled={selectedSpmbIds.size === 0}
                className="h-9 text-xs rounded-xl font-bold bg-blue-600 hover:bg-blue-700 text-white"
              >
                Impor Santri Terpilih ({selectedSpmbIds.size})
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Santri Aktif Hijrah */}
      <Dialog open={hijrahDialogOpen} onOpenChange={setHijrahDialogOpen}>
        <DialogContent className="max-w-5xl w-[95vw] md:w-full h-auto max-h-[90vh] flex flex-col p-6 rounded-2xl">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold flex items-center gap-2 text-slate-800">
              <Users size={20} className="text-emerald-600" />
              Santri Aktif dari Hijrah API
            </DialogTitle>
          </DialogHeader>

          {/* Filter & Pencarian */}
          <div className="py-4 grid grid-cols-1 md:grid-cols-3 gap-3 border-b border-slate-100">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama, NIS, kelas..."
                value={hijrahSearchQuery}
                onChange={e => setHijrahSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 text-xs outline-none focus:ring-2 focus:ring-emerald-100 bg-slate-50 focus:bg-white"
              />
            </div>
            <select
              value={hijrahFilterLembaga}
              onChange={e => setHijrahFilterLembaga(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs outline-none focus:ring-2 focus:ring-emerald-100 bg-slate-50 cursor-pointer"
            >
              <option value="ALL">Semua Lembaga</option>
              <option value="SDITA">SDITA</option>
              <option value="SMPITA">SMPITA</option>
              <option value="SMAITA">SMAITA</option>
              <option value="MTA">MTA</option>
            </select>
            <select
              value={hijrahFilterStatus}
              onChange={e => setHijrahFilterStatus(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs outline-none focus:ring-2 focus:ring-emerald-100 bg-slate-50 cursor-pointer"
            >
              <option value="ALL">Semua Status</option>
              <option value="Aktif">Aktif</option>
              <option value="Calon">Calon</option>
              <option value="Lulus">Lulus</option>
              <option value="Keluar">Keluar</option>
            </select>
          </div>

          {/* Ringkasan */}
          <div className="flex items-center justify-between py-2 text-xs text-slate-500">
            <span>
              Menampilkan <strong>{filteredHijrahStudents.length}</strong> dari <strong>{hijrahStudentsList.length}</strong> santri
            </span>
            <button
              onClick={() => {
                if (selectedHijrahIds.size === filteredHijrahStudents.length) {
                  setSelectedHijrahIds(new Set());
                } else {
                  setSelectedHijrahIds(new Set(filteredHijrahStudents.map(s => s.id)));
                }
              }}
              className="text-emerald-600 hover:underline font-medium"
            >
              {selectedHijrahIds.size === filteredHijrahStudents.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
            </button>
          </div>

          {/* Tabel */}
          <div className="flex-1 overflow-y-auto max-h-[50vh]">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 bg-white z-10">
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400">
                  <th className="pb-2 w-10 text-center">
                    <Checkbox
                      checked={filteredHijrahStudents.length > 0 && filteredHijrahStudents.every(s => selectedHijrahIds.has(s.id))}
                      onCheckedChange={checked => {
                        const next = new Set(selectedHijrahIds);
                        if (checked) filteredHijrahStudents.forEach(s => next.add(s.id));
                        else filteredHijrahStudents.forEach(s => next.delete(s.id));
                        setSelectedHijrahIds(next);
                      }}
                    />
                  </th>
                  <th className="pb-2 pr-3">Nama</th>
                  <th className="pb-2 pr-3">NIS</th>
                  <th className="pb-2 pr-3">NISN</th>
                  <th className="pb-2 pr-3">NIK</th>
                  <th className="pb-2 pr-3">Kelas</th>
                  <th className="pb-2 pr-3">Lembaga</th>
                  <th className="pb-2 pr-3">Tgl Lahir</th>
                  <th className="pb-2 pr-3">Nama Ayah</th>
                  <th className="pb-2 pr-3">HP Ortu</th>
                  <th className="pb-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-xs">
                {filteredHijrahStudents.length > 0 ? (
                  filteredHijrahStudents.map(s => {
                    const isChecked = selectedHijrahIds.has(s.id);
                    const statusColor =
                      s.status === 'Aktif' ? 'bg-emerald-100 text-emerald-700' :
                      s.status === 'Calon' ? 'bg-blue-100 text-blue-700' :
                      s.status === 'Lulus' ? 'bg-purple-100 text-purple-700' :
                      'bg-slate-100 text-slate-500';
                    return (
                      <tr
                        key={s.id}
                        className={`hover:bg-slate-50 transition-colors cursor-pointer ${isChecked ? 'bg-emerald-50/40' : ''}`}
                        onClick={() => {
                          const next = new Set(selectedHijrahIds);
                          if (next.has(s.id)) next.delete(s.id);
                          else next.add(s.id);
                          setSelectedHijrahIds(next);
                        }}
                      >
                        <td className="py-2.5 text-center" onClick={e => e.stopPropagation()}>
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={checked => {
                              const next = new Set(selectedHijrahIds);
                              if (checked) next.add(s.id);
                              else next.delete(s.id);
                              setSelectedHijrahIds(next);
                            }}
                          />
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-slate-800">{s.nama}</td>
                        <td className="py-2.5 pr-3 text-slate-500 font-mono text-[11px]">{s.nis || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-500 font-mono text-[11px]">{s.nisn || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-500 font-mono text-[11px]">{s.nik || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{s.kelas || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-500">{s.tingkat || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-500 text-[11px]">{s.tanggalLahir || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-500 text-[11px]">{s.namaAyah || '—'}</td>
                        <td className="py-2.5 pr-3 text-slate-500 font-mono text-[11px]">{s.hpOrtu || '—'}</td>
                        <td className="py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusColor}`}>
                            {s.status || 'Aktif'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-400">
                      Tidak ada data santri yang sesuai filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-400 self-center">
              Terpilih: <strong>{selectedHijrahIds.size}</strong> santri
            </span>
            <div className="flex gap-2">
              <DialogClose asChild>
                <Button variant="outline" className="h-9 text-xs rounded-xl font-medium">
                  Batal
                </Button>
              </DialogClose>
              <Button
                onClick={handleImportSelectedHijrah}
                disabled={selectedHijrahIds.size === 0 || importingHijrah}
                className="h-9 text-xs rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {importingHijrah ? 'Menyimpan...' : `Simpan ke Database (${selectedHijrahIds.size})`}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
};

/* ─────────────────────────────────────
   Helper components untuk form baru
───────────────────────────────────── */

interface SFormSectionProps { title: string; icon: React.ReactNode; children: React.ReactNode; }
function SFormSection({ title, icon, children }: SFormSectionProps) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        <span style={{ color: '#1B7A5C' }}>{icon}</span>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h4>
        <div className="flex-1 h-px bg-slate-100" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">{children}</div>
    </div>
  );
}
function SField({ children }: { children: React.ReactNode }) { return <div>{children}</div>; }
function SFieldFull({ children }: { children: React.ReactNode }) { return <div className="sm:col-span-2">{children}</div>; }

interface SFormLabelProps { children: React.ReactNode; required?: boolean; hint?: string; }
function SFormLabel({ children, required, hint }: SFormLabelProps) {
  return (
    <div className="flex items-baseline gap-1.5 mb-1.5">
      <label className="text-sm font-medium text-slate-700">{children}</label>
      {required
        ? <span className="text-xs" style={{ color: '#C0392B' }}>*</span>
        : <span className="text-[11px] text-slate-400">(opsional)</span>}
      {hint && <span className="text-[11px] text-slate-400">— {hint}</span>}
    </div>
  );
}

interface STextInputProps {
  id?: string; placeholder?: string; value: string;
  onChange: (v: string) => void; onBlur?: () => void;
  state?: 'idle' | 'valid' | 'error'; error?: string;
  icon?: React.ReactNode; counter?: string;
  inputMode?: React.InputHTMLAttributes<HTMLInputElement>['inputMode'];
  disabled?: boolean;
}
function STextInput({ id, placeholder, value, onChange, onBlur, state = 'idle', error, icon, counter, inputMode, disabled }: STextInputProps) {
  const borderColor = state === 'error' ? '#C0392B' : state === 'valid' ? '#1B7A5C' : undefined;
  return (
    <div>
      <div className="relative">
        {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span>}
        <input
          id={id} placeholder={placeholder} value={value} inputMode={inputMode} disabled={disabled}
          onChange={e => onChange(e.target.value)} onBlur={onBlur}
          className="w-full h-10 pl-9 pr-10 rounded-lg border bg-slate-50 text-sm text-slate-800 placeholder-slate-400 outline-none transition-colors focus:bg-white focus:ring-2 focus:ring-emerald-100"
          style={{ borderColor: borderColor || '#E2E8F0' }}
        />
        {state === 'valid' && <Check size={15} className="absolute right-3 top-1/2 -translate-y-1/2" color="#1B7A5C" />}
        {state === 'error' && <AlertCircle size={15} className="absolute right-3 top-1/2 -translate-y-1/2" color="#C0392B" />}
        {counter && state === 'idle' && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">{counter}</span>
        )}
      </div>
      {state === 'error' && error && <p className="mt-1 text-xs" style={{ color: '#C0392B' }}>{error}</p>}
    </div>
  );
}

interface SSelectInputProps {
  id?: string; value: string; onChange: (v: string) => void; onBlur?: () => void;
  state?: 'idle' | 'valid' | 'error'; error?: string;
  options: { value: string; label: string }[]; icon?: React.ReactNode;
  placeholder?: string;
}
function SSelectInput({ id, value, onChange, onBlur, state = 'idle', error, options, icon, placeholder }: SSelectInputProps) {
  const borderColor = state === 'error' ? '#C0392B' : state === 'valid' ? '#1B7A5C' : undefined;
  return (
    <div>
      <div className="relative">
        {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10">{icon}</span>}
        <select
          id={id} value={value} onBlur={onBlur}
          onChange={e => onChange(e.target.value)}
          className="w-full h-10 pl-9 pr-9 rounded-lg border bg-slate-50 text-sm text-slate-800 outline-none transition-colors focus:bg-white focus:ring-2 focus:ring-emerald-100 appearance-none cursor-pointer"
          style={{ borderColor: borderColor || '#E2E8F0' }}
        >
          <option value="">{placeholder || 'Pilih...'}</option>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      </div>
      {state === 'error' && error && <p className="mt-1 text-xs" style={{ color: '#C0392B' }}>{error}</p>}
    </div>
  );
}

interface STextareaProps {
  id?: string; placeholder?: string; value: string;
  onChange: (v: string) => void;
}
function STextarea({ id, placeholder, value, onChange }: STextareaProps) {
  return (
    <textarea
      id={id} placeholder={placeholder} value={value}
      onChange={e => onChange(e.target.value)}
      className="w-full min-h-[60px] rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-800 placeholder-slate-400 outline-none transition-colors focus:bg-white focus:ring-2 focus:ring-emerald-100 p-3 resize-y"
    />
  );
}

export default AddStudentPage;
