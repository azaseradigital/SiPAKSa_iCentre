import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  FileDown, 
  PlusCircle, 
  Search, 
  Trash2, 
  Eye, 
  Pencil, 
  Archive, 
  Calendar, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  User, 
  Phone, 
  MapPin, 
  FileText,
  Loader2,
  X,
  School,
  ShieldAlert,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { ArsipSanksiData, downloadSanksiZip, getKepsekDefaultByLembaga, resolveKepalaSekolah, formatAsramaDanMusyrif } from '@/utils/sanksiDocxGenerator';
import { sanksiApi } from '@/services/sipaksaApi';
import { AdminDataService } from '@/services/adminDataService';
import { formatInstitution, cn } from '@/lib/utils';

import { useAuth } from '@/contexts/AuthContext';
import { canAccessArsipSanksi } from '@/config/rolesConfig';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';

const LEMBAGA_TABS = ['SEMUA', 'SMPITA', 'SMAITA', 'MTA', 'SDITA'] as const;
type LembagaFilter = typeof LEMBAGA_TABS[number] | 'TKTA';

const VIOLATION_SUGGESTIONS = [
  "Menggunakan / Menyimpan HP di Asrama Tanpa Izin",
  "Keluar / Meninggalkan Lingkungan Asrama Tanpa Izin",
  "Membawa / Menyimpan Rokok atau Vape",
  "Perkelahian / Tindak Kekerasan Sesama Santri",
  "Mencuri / Ghosob Barang Milik Orang Lain",
  "Mengintimidasi / Perundungan (Bullying)",
  "Tidak Mengikuti Sholat Berjamaah di Masjid Berulang Kali",
  "Terlambat / Bolos KBM dan Halaqah Tahfizh",
  "Berkomunikasi Tidak Syar'i dengan Lawan Jenis",
  "Merusak Fasilitas / Inventaris Pesantren"
];

export function normalizeAsramaKey(str: string): string {
  let s = (str || '').toLowerCase().trim();
  s = s.replace(/^asrama\s+/i, '');
  s = s.replace(/[^a-z0-9]/g, '');
  // Normalkan variasi ejaan umum seperti Ustman <-> Utsman <-> Usman
  s = s.replace(/ustm/g, 'utsm').replace(/usm/g, 'utsm');
  s = s.replace(/^omar/, 'umar');
  s = s.replace(/^zayd/, 'zaid');
  if (s.includes('bakar')) s = 'abubakar';
  return s;
}

export function resolveStudentAsramaAndMusyrif(
  details?: { tingkat?: string; dormitory?: string; asrama?: string } | null,
  asramaList: Array<{ id?: string; code?: string; name?: string; musyrif?: string }> = []
): { asrama: string; musyrif: string } {
  if (!details) {
    return { asrama: 'Non-Asrama', musyrif: '-' };
  }

  const inst = (details.tingkat || '').toUpperCase().trim();
  const rawDorm = (details.dormitory || details.asrama || '').trim();
  const raw = rawDorm.toLowerCase();

  // If SDITA (seluruh siswa SDITA adalah Non-Asrama)
  if (inst === 'SDITA' || inst === 'SD') {
    return { asrama: 'Non-Asrama', musyrif: '-' };
  }

  // If explicit Non-Asrama / Kosong
  if (!raw || raw === 'non asrama' || raw === 'non-asrama' || raw === 'tanpa asrama' || raw === 'belum ada') {
    return { asrama: 'Non-Asrama', musyrif: '-' };
  }

  // Cari langsung dari data live RTDB asramaList (sinkron dengan /asrama-management)
  const keyToMatch = normalizeAsramaKey(raw);
  const matchedDb = asramaList.find(a => {
    if (a.id === rawDorm) return true;
    const aKey = normalizeAsramaKey(a.name || a.code || '');
    return (
      aKey === keyToMatch ||
      (aKey.length >= 3 && keyToMatch.includes(aKey)) ||
      (keyToMatch.length >= 3 && aKey.includes(keyToMatch))
    );
  });

  if (matchedDb && matchedDb.name) {
    const rawMus = (matchedDb.musyrif || '').trim();
    let musyrif = '-';
    if (rawMus && rawMus !== '-' && rawMus.toLowerCase() !== 'non asrama') {
      musyrif = /^(ustadz|ustaz|ust|akh|ustadzah|usth)\.?\s+/i.test(rawMus)
        ? rawMus
        : `Ustadz ${rawMus}`;
    }
    const asramaName = matchedDb.name.toLowerCase().startsWith('asrama')
      ? matchedDb.name
      : `Asrama ${matchedDb.name}`;
    return {
      asrama: asramaName,
      musyrif
    };
  }

  const dormName = rawDorm.toLowerCase().startsWith('asrama') ? rawDorm : `Asrama ${rawDorm}`;
  return { asrama: dormName, musyrif: 'Musyrif Asrama' };
}

interface ArsipSanksiTabProps {
  userRole: string | null;
  allStudentsList: Array<{ id: string; nama: string; kelas: string; tingkat: string }>;
  studentDetailsMap?: Map<string, any>;
  currentUser: any;
}

export const ArsipSanksiTab: React.FC<ArsipSanksiTabProps> = ({
  userRole,
  allStudentsList,
  studentDetailsMap,
  currentUser,
}) => {
  const { toast } = useToast();
  const confirm = useConfirm();
  const auth = useAuth();
  const canSeeTkta = useCanSeeTkta();
  const visibleLembagaTabs: readonly LembagaFilter[] = canSeeTkta
    ? ['SEMUA', 'TKTA', 'SMPITA', 'SMAITA', 'MTA', 'SDITA']
    : LEMBAGA_TABS;

  const [archives, setArchives] = useState<ArsipSanksiData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLembaga, setSelectedLembaga] = useState<LembagaFilter>('SEMUA');
  const [filterTahap, setFilterTahap] = useState<string>('all');

  // Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedArchive, setSelectedArchive] = useState<ArsipSanksiData | null>(null);
  const [editingArchiveId, setEditingArchiveId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Asrama List
  const [asramaList, setAsramaList] = useState<Array<{ id: string; name: string; code?: string; musyrif?: string }>>([]);

  // Student Picker inside modal
  const [modalLembagaTab, setModalLembagaTab] = useState<LembagaFilter>('SEMUA');
  const [studentSearchKeyword, setStudentSearchKeyword] = useState('');
  const [isPickerExpanded, setIsPickerExpanded] = useState(true);

  // Form State
  const [formNamaSantri, setFormNamaSantri] = useState('');
  const [formNis, setFormNis] = useState('');
  const [formKelas, setFormKelas] = useState('');
  const [formTingkat, setFormTingkat] = useState('');
  const [formAsrama, setFormAsrama] = useState('');
  const [formCurrentStudentPoints, setFormCurrentStudentPoints] = useState<number>(0);
  const [formJenisPelanggaran, setFormJenisPelanggaran] = useState('');
  const [formKronologi, setFormKronologi] = useState('');
  const [formPoinPelanggaran, setFormPoinPelanggaran] = useState<number>(50);
  const [formTotalPoin, setFormTotalPoin] = useState<number>(50);
  const [formTahapSanksi, setFormTahapSanksi] = useState<'SP1' | 'SP2' | 'SP3' | 'Peringatan' | 'Dikeluarkan'>('SP1');
  const [formTanggalMulai, setFormTanggalMulai] = useState<string>('');
  const [formTanggalSelesai, setFormTanggalSelesai] = useState<string>('');
  const [formTanggalPertemuan, setFormTanggalPertemuan] = useState<string>('');
  const [formNamaMusyrif, setFormNamaMusyrif] = useState('');
  const [formNamaKepsek, setFormNamaKepsek] = useState('');
  const [formNamaWali, setFormNamaWali] = useState('');
  const [formHubunganWali, setFormHubunganWali] = useState('Orang Tua Kandung');
  const [formHpWali, setFormHpWali] = useState('');
  const [formAlamatWali, setFormAlamatWali] = useState('');

  // Pemeriksaan hak akses: Hanya Admin, Kepala Sekolah/Mudir, dan Kesiswaan (Rahasia)
  const isAuthorized = useMemo(() => {
    return canAccessArsipSanksi(userRole || auth.role, auth.roles, auth.positions);
  }, [userRole, auth.role, auth.roles, auth.positions]);

  // Arsip sanksi - sumber data: Cloudflare Worker (D1)
  const loadArchives = useCallback(async () => {
    try {
      const rows = (await sanksiApi.listArsip()) as any[];
      const list: ArsipSanksiData[] = rows.map((row: any) => ({
        id: row.id,
        ...row,
        createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
        namaSantri: row.nama_santri,
        tingkat: row.tingkat,
        kelas: row.kelas,
        asrama: row.asrama,
        namaWali: row.nama_wali,
        hpWali: row.hp_wali,
        hubunganWali: row.hubungan_wali,
        alamatWali: row.alamat_wali,
        jenisPelanggaran: row.jenis_pelanggaran,
        kronologi: row.kronologi,
        poinPelanggaran: row.poin_pelanggaran,
        totalPoin: row.total_poin,
        tahapSanksi: row.tahap_sanksi,
        tanggalPertemuan: row.tanggal_pertemuan,
        tanggalSkorsingMulai: row.tanggal_skorsing_mulai,
        tanggalSkorsingSelesai: row.tanggal_skorsing_selesai,
        namaMusyrif: row.nama_musyrif,
        namaKepalaSekolah: row.nama_kepala_sekolah,
        createdBy: row.created_by,
        createdByName: row.created_by_name,
      }));
      setArchives(list);
    } catch (error) {
      console.error('Error reading arsip sanksi:', error);
      setArchives([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArchives();
    AdminDataService.getAsrama()
      .then(list => setAsramaList((list || []) as any))
      .catch(error => console.error('Error reading asrama:', error));
  }, [loadArchives]);

  // Filtered students for picker in modal
  const filteredStudentsForPicker = useMemo(() => {
    return allStudentsList.filter((s) => {
      const inst = formatInstitution(s.tingkat);
      if (!canSeeTkta && inst === 'TKTA') return false;
      const matchLembaga = modalLembagaTab === 'SEMUA' || inst === modalLembagaTab;
      
      const q = studentSearchKeyword.toLowerCase().trim();
      const details = studentDetailsMap?.get(s.nama);
      const nis = details?.nis || '';
      
      const matchSearch =
        !q ||
        s.nama.toLowerCase().includes(q) ||
        s.kelas?.toLowerCase().includes(q) ||
        nis.toLowerCase().includes(q);

      return matchLembaga && matchSearch;
    });
  }, [allStudentsList, modalLembagaTab, studentSearchKeyword, studentDetailsMap, canSeeTkta]);

  // Handle student selection and auto-filling
  const handleSelectStudent = (nama: string) => {
    setFormNamaSantri(nama);
    const details = studentDetailsMap?.get(nama);
    if (details) {
      const inst = formatInstitution(details.tingkat || '');
      setFormNis(details.nis || '');
      setFormKelas(details.kelas || '');
      setFormTingkat(inst);
      
      const currentPts = details.points || 0;
      setFormCurrentStudentPoints(currentPts);

      const total = currentPts + formPoinPelanggaran;
      setFormTotalPoin(total);

      // Auto recommend stage
      if (total >= 100) setFormTahapSanksi('Dikeluarkan');
      else if (total >= 81) setFormTahapSanksi('SP3');
      else if (total >= 51) setFormTahapSanksi('SP2');
      else if (total >= 31) setFormTahapSanksi('SP1');
      else setFormTahapSanksi('Peringatan');

      setFormNamaWali(details.namaAyah || details.namaIbu || '');
      setFormHpWali(details.hpOrtu || '');
      setFormAlamatWali(details.alamat || '');

      // Asrama & Musyrif Asrama (100% Otomatis terdeteksi)
      const { asrama: autoAsrama, musyrif: autoMusyrif } = resolveStudentAsramaAndMusyrif(details, asramaList);
      setFormAsrama(autoAsrama);
      setFormNamaMusyrif(autoMusyrif);
      setFormNamaKepsek(getKepsekDefaultByLembaga(inst));
    }
    setIsPickerExpanded(false);
  };

  // Open modal and set default dates for CREATE
  const handleOpenCreateModal = () => {
    const today = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);

    const fmtDate = (d: Date) => format(d, 'd MMMM yyyy', { locale: idLocale });
    
    setFormTanggalMulai(fmtDate(today));
    setFormTanggalSelesai(fmtDate(nextWeek));
    setFormTanggalPertemuan(fmtDate(today));
    
    setFormNamaSantri('');
    setFormNis('');
    setFormKelas('');
    setFormTingkat('');
    setFormAsrama('');
    setFormCurrentStudentPoints(0);
    setFormJenisPelanggaran('');
    setFormKronologi('');
    setFormPoinPelanggaran(50);
    setFormTotalPoin(50);
    setFormTahapSanksi('SP1');
    setFormNamaWali('');
    setFormHpWali('');
    setFormAlamatWali('');
    setFormNamaMusyrif('');
    setFormNamaKepsek('');

    setModalLembagaTab('SEMUA');
    setStudentSearchKeyword('');
    setIsPickerExpanded(true);

    setIsCreateOpen(true);
  };

  // Open modal for EDIT
  const handleOpenEditModal = (item: ArsipSanksiData) => {
    setEditingArchiveId(item.id || null);
    const inst = formatInstitution(item.tingkat || '');
    setFormNamaSantri(item.namaSantri || '');
    setFormNis(item.nis || '');
    setFormKelas(item.kelas || '');
    setFormTingkat(inst);

    const details = studentDetailsMap?.get(item.namaSantri);
    const resolved = resolveStudentAsramaAndMusyrif(details || { tingkat: inst, dormitory: item.asrama }, asramaList);

    let dorm = (item.asrama || '').trim();
    let musyrif = (item.namaMusyrif || '').trim();

    // Auto-resolve jika asrama atau musyrif belum terisi atau berisi data lama/default
    if (!dorm || dorm === '' || dorm === 'Asrama Pondok' || (dorm === 'Non-Asrama' && details?.dormitory && details.dormitory !== 'Non Asrama')) {
      dorm = resolved.asrama;
    }
    if (!musyrif || musyrif === '' || musyrif.toLowerCase().includes('pembina') || (resolved.musyrif && resolved.musyrif !== '-' && resolved.musyrif !== 'Musyrif Asrama')) {
      // Jika asrama terdeteksi dari database live, prioritaskan musyrif resmi dari database
      dorm = resolved.asrama;
      musyrif = resolved.musyrif;
    } else {
      if (musyrif && musyrif !== '-' && !/^(ustadz|ustaz|ust|akh)\.?\s+/i.test(musyrif)) {
        musyrif = `Ustadz ${musyrif}`;
      }
    }

    setFormAsrama(dorm);
    setFormNamaMusyrif(musyrif);
    setFormJenisPelanggaran(item.jenisPelanggaran || '');
    setFormKronologi(item.kronologi || '');
    setFormPoinPelanggaran(item.poinPelanggaran || 50);
    setFormTotalPoin(item.totalPoin || 50);
    setFormTahapSanksi(item.tahapSanksi || 'SP1');
    setFormTanggalMulai(item.tanggalSkorsingMulai || '');
    setFormTanggalSelesai(item.tanggalSkorsingSelesai || '');
    setFormTanggalPertemuan(item.tanggalPertemuan || '');
    setFormNamaKepsek(resolveKepalaSekolah(inst, item.namaKepalaSekolah));
    setFormNamaWali(item.namaWali || '');
    setFormHubunganWali(item.hubunganWali || 'Orang Tua Kandung');
    setFormHpWali(item.hpWali || '');
    setFormAlamatWali(item.alamatWali || '');

    setFormCurrentStudentPoints(details?.points || 0);

    setModalLembagaTab('SEMUA');
    setStudentSearchKeyword('');
    setIsPickerExpanded(false);

    setIsEditOpen(true);
  };

  // Save to D1 (CREATE)
  const handleSaveArchive = async (andDownloadZip = false) => {
    if (!formNamaSantri || !formJenisPelanggaran) {
      toast({
        title: 'Data Belum Lengkap',
        description: 'Nama santri dan jenis pelanggaran wajib diisi.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const recordData: ArsipSanksiData = {
        namaSantri: formNamaSantri,
        nis: formNis || '',
        kelas: formKelas,
        tingkat: formTingkat,
        asrama: formAsrama,
        jenisPelanggaran: formJenisPelanggaran,
        kronologi: formKronologi,
        poinPelanggaran: Number(formPoinPelanggaran),
        totalPoin: Number(formTotalPoin),
        tahapSanksi: formTahapSanksi,
        tanggalSkorsingMulai: formTanggalMulai,
        tanggalSkorsingSelesai: formTanggalSelesai,
        tanggalPertemuan: formTanggalPertemuan,
        namaMusyrif: formNamaMusyrif,
        namaKepalaSekolah: formNamaKepsek,
        namaWali: formNamaWali,
        hubunganWali: formHubunganWali,
        hpWali: formHpWali,
        alamatWali: formAlamatWali,
        createdAt: Date.now(),
        createdBy: currentUser?.uid || '',
        createdByName: currentUser?.displayName || currentUser?.email || 'Petugas',
      };

      await sanksiApi.createArsip(recordData);
      await loadArchives();

      toast({
        title: 'Arsip Sanksi Tersimpan',
        description: `Berkas sanksi ${formNamaSantri} berhasil diarsipkan.`,
        variant: 'success',
      });

      setIsCreateOpen(false);

      if (andDownloadZip) {
        toast({
          title: 'Membuat Berkas ZIP',
          description: 'Sedang men-generate 7 dokumen Word terisi otomatis...',
        });
        await downloadSanksiZip(recordData);
      }
    } catch (error) {
      console.error("Error saving archive:", error);
      toast({
        title: 'Gagal Menyimpan',
        description: 'Terjadi kesalahan saat menyimpan arsip.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update in D1 (EDIT)
  const handleUpdateArchive = async (andDownloadZip = false) => {
    if (!editingArchiveId) return;
    if (!formNamaSantri || !formJenisPelanggaran) {
      toast({
        title: 'Data Belum Lengkap',
        description: 'Nama santri dan jenis pelanggaran wajib diisi.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const recordData: Partial<ArsipSanksiData> = {
        namaSantri: formNamaSantri,
        nis: formNis || '',
        kelas: formKelas,
        tingkat: formTingkat,
        asrama: formAsrama,
        jenisPelanggaran: formJenisPelanggaran,
        kronologi: formKronologi,
        poinPelanggaran: Number(formPoinPelanggaran),
        totalPoin: Number(formTotalPoin),
        tahapSanksi: formTahapSanksi,
        tanggalSkorsingMulai: formTanggalMulai,
        tanggalSkorsingSelesai: formTanggalSelesai,
        tanggalPertemuan: formTanggalPertemuan,
        namaMusyrif: formNamaMusyrif,
        namaKepalaSekolah: formNamaKepsek,
        namaWali: formNamaWali,
        hubunganWali: formHubunganWali,
        hpWali: formHpWali,
        alamatWali: formAlamatWali,
      };

      await sanksiApi.ubahArsip(editingArchiveId, recordData);
      await loadArchives();

      toast({
        title: 'Arsip Berhasil Diperbarui',
        description: `Perubahan data surat sanksi ${formNamaSantri} berhasil disimpan.`,
        variant: 'success',
      });

      setIsEditOpen(false);

      if (andDownloadZip) {
        toast({
          title: 'Membuat Berkas ZIP Baru',
          description: 'Sedang men-generate ulang 7 dokumen Word terisi...',
        });
        await downloadSanksiZip({ id: editingArchiveId, ...recordData } as ArsipSanksiData);
      }
    } catch (error) {
      console.error("Error updating archive:", error);
      toast({
        title: 'Gagal Memperbarui',
        description: 'Terjadi kesalahan saat memperbarui arsip.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Download ZIP
  const handleDownloadZip = async (item: ArsipSanksiData) => {
    try {
      setDownloadingId(item.id || 'current');
      toast({
        title: 'Mengunduh Dokumen Lengkap',
        description: `Sedang menyiapkan berkas sanksi ${item.namaSantri}...`,
      });

      const details = studentDetailsMap?.get(item.namaSantri);
      const resolved = resolveStudentAsramaAndMusyrif(details || { tingkat: item.tingkat, dormitory: item.asrama }, asramaList);

      let dorm = (item.asrama || '').trim();
      let musyrif = (item.namaMusyrif || '').trim();

      if (!dorm || dorm === '' || dorm === 'Asrama Pondok' || dorm.toLowerCase().includes('ustman') || (dorm === 'Non-Asrama' && details?.dormitory && details.dormitory !== 'Non Asrama')) {
        dorm = resolved.asrama;
      }
      if (!musyrif || musyrif === '' || musyrif.toLowerCase().includes('musyrif asrama') || musyrif.toLowerCase().includes('pembina') || (resolved.musyrif && resolved.musyrif !== '-' && resolved.musyrif !== 'Musyrif Asrama')) {
        dorm = resolved.asrama;
        musyrif = resolved.musyrif;
      }

      const itemToDownload: ArsipSanksiData = {
        ...item,
        asrama: dorm,
        namaMusyrif: musyrif,
      };

      await downloadSanksiZip(itemToDownload);
      toast({
        title: 'Unduhan Selesai',
        description: `Berkas ZIP sanksi ${item.namaSantri} berhasil diunduh.`,
        variant: 'success',
      });
    } catch (error) {
      console.error("Error downloading sanksi zip:", error);
      toast({
        title: 'Gagal Mengunduh',
        description: 'Terjadi kesalahan saat membuat berkas dokumen ZIP.',
        variant: 'destructive',
      });
    } finally {
      setDownloadingId(null);
    }
  };

  // Delete Archive
  const handleDeleteArchive = async (id: string, nama: string) => {
    const confirmed = await confirm({
      title: 'Hapus arsip sanksi?',
      description: `Arsip sanksi untuk ${nama} akan dihapus dan tidak dapat dikembalikan.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await sanksiApi.hapusArsip(id);
      await loadArchives();
      toast({
        title: 'Arsip Dihapus',
        description: `Arsip sanksi ${nama} telah dihapus.`,
        variant: 'success',
      });
    } catch (error) {
      console.error("Error deleting archive:", error);
      toast({
        title: 'Gagal Menghapus',
        description: 'Terjadi kesalahan saat menghapus arsip.',
        variant: 'destructive',
      });
    }
  };

  // Arsip TKTA hanya terlihat oleh staf TKTA & admin
  const visibleArchives = useMemo(() => {
    if (canSeeTkta) return archives;
    return archives.filter(item => formatInstitution(item.tingkat) !== 'TKTA');
  }, [archives, canSeeTkta]);

  // Filtered archives
  const filteredArchives = useMemo(() => {
    return visibleArchives.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        item.namaSantri?.toLowerCase().includes(q) ||
        item.kelas?.toLowerCase().includes(q) ||
        item.nis?.toLowerCase().includes(q) ||
        item.jenisPelanggaran?.toLowerCase().includes(q) ||
        item.namaWali?.toLowerCase().includes(q);

      const inst = formatInstitution(item.tingkat);
      const matchLembaga = selectedLembaga === 'SEMUA' || inst === selectedLembaga;
      const matchTahap = filterTahap === 'all' || item.tahapSanksi === filterTahap;

      return matchLembaga && matchSearch && matchTahap;
    });
  }, [visibleArchives, selectedLembaga, searchQuery, filterTahap]);

  const stats = useMemo(() => {
    return {
      total: visibleArchives.length,
      sp1: visibleArchives.filter(a => a.tahapSanksi === 'SP1').length,
      sp2: visibleArchives.filter(a => a.tahapSanksi === 'SP2').length,
      sp3: visibleArchives.filter(a => a.tahapSanksi === 'SP3').length,
    };
  }, [visibleArchives]);

  const getBadgeColor = (tahap: string) => {
    switch (tahap) {
      case 'SP1':
        return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 font-bold';
      case 'SP2':
        return 'bg-orange-100 text-orange-900 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 font-bold';
      case 'SP3':
        return 'bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 font-extrabold';
      case 'Dikeluarkan':
        return 'bg-red-700 text-white font-extrabold';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-300';
    }
  };

  // Reusable Form Fields for Create & Edit Dialogs
  const renderFormContent = (isEditing = false) => (
    <div className="space-y-5 py-3">
      {/* ── STEP 1: PEMILIHAN SANTRI ──── */}
      <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <User className="h-4 w-4 text-emerald-600" />
            1. Santri yang Bersangkutan *
          </Label>
          {formNamaSantri && !isPickerExpanded && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsPickerExpanded(true)}
              className="h-7 text-xs text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 px-2 rounded-lg font-bold"
            >
              Ganti Santri
            </Button>
          )}
        </div>

        {/* Tampilan Santri Terpilih */}
        {formNamaSantri && !isPickerExpanded ? (
          <div className="p-3.5 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 rounded-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white font-bold flex items-center justify-center text-sm shrink-0">
                {formNamaSantri.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">
                  {formNamaSantri}
                </div>
                <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="bg-white text-emerald-800 border-emerald-300 font-bold text-[10px] px-1.5 py-0">
                    {formTingkat || 'Lembaga'}
                  </Badge>
                  <span>Kelas {formKelas}</span>
                  {formNis && <span>• NIS: {formNis}</span>}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block">Poin Awal</span>
              <span className="text-sm font-black text-rose-600">{formCurrentStudentPoints} Poin</span>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Tab Filter Lembaga */}
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {visibleLembagaTabs.map((lem) => {
                const isActive = modalLembagaTab === lem;
                return (
                  <button
                    key={lem}
                    type="button"
                    onClick={() => setModalLembagaTab(lem)}
                    className={cn(
                      "px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0",
                      isActive
                        ? "bg-emerald-700 text-white shadow-sm"
                        : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 border border-slate-200/80"
                    )}
                  >
                    {lem}
                  </button>
                );
              })}
            </div>

            {/* Input Pencarian Santri */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Ketik nama santri, NIS, atau kelas..."
                value={studentSearchKeyword}
                onChange={(e) => setStudentSearchKeyword(e.target.value)}
                className="pl-9 pr-9 h-10 rounded-xl bg-white dark:bg-slate-900 text-xs border-slate-200"
              />
              {studentSearchKeyword && (
                <button
                  type="button"
                  onClick={() => setStudentSearchKeyword('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* List Hasil Pencarian Santri */}
            <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {filteredStudentsForPicker.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  Tidak ada santri ditemukan pada lembaga <strong>{modalLembagaTab}</strong>.
                </div>
              ) : (
                filteredStudentsForPicker.map((s) => {
                  const inst = formatInstitution(s.tingkat);
                  const isSelected = formNamaSantri === s.nama;
                  const details = studentDetailsMap?.get(s.nama);
                  const pts = details?.points || 0;

                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectStudent(s.nama)}
                      className={cn(
                        "w-full text-left px-3.5 py-2.5 flex items-center justify-between hover:bg-emerald-50/70 dark:hover:bg-slate-800 transition-colors text-xs",
                        isSelected && "bg-emerald-50 dark:bg-emerald-950/40 font-bold"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-[11px] shrink-0">
                          {s.nama.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="truncate">
                          <span className="font-semibold text-slate-800 dark:text-slate-100">{s.nama}</span>
                          <span className="text-[11px] text-slate-400 ml-2">Kelas {s.kelas}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                          {inst}
                        </Badge>
                        {pts > 0 && (
                          <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                            {pts} Poin
                          </span>
                        )}
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── STEP 2: RINCIAN PELANGGARAN & POIN ─────────────────────── */}
      <div className="space-y-3">
        <Label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <ShieldAlert className="h-4 w-4 text-emerald-600" />
          2. Rincian Pelanggaran & Akumulasi Poin *
        </Label>

        <div className="space-y-2">
          <Label className="text-[11px] font-semibold text-slate-600">Jenis Pelanggaran *</Label>
          <Input
            value={formJenisPelanggaran}
            onChange={(e) => setFormJenisPelanggaran(e.target.value)}
            placeholder="Ketik atau pilih jenis pelanggaran..."
            className="h-10 rounded-xl text-xs"
          />

          {/* Quick Suggestion Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-[10px] text-slate-400 font-semibold shrink-0 flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-amber-500" /> Contoh:
            </span>
            {VIOLATION_SUGGESTIONS.slice(0, 4).map((sug, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setFormJenisPelanggaran(sug)}
                className="text-[10px] bg-slate-100 hover:bg-emerald-100 hover:text-emerald-800 text-slate-600 px-2 py-1 rounded-lg shrink-0 transition-colors"
              >
                {sug.split(' ')[0]} {sug.split(' ')[1]}...
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[11px] font-semibold text-slate-600">Kronologi Singkat / Catatan Fakta</Label>
          <Textarea
            value={formKronologi}
            onChange={(e) => setFormKronologi(e.target.value)}
            placeholder="Uraikan waktu, tempat, dan fakta kejadian secara ringkas..."
            className="rounded-xl text-xs min-h-[65px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/80">
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Poin Pelanggaran Ini</Label>
            <Input
              type="number"
              value={formPoinPelanggaran}
              onChange={(e) => {
                const val = Number(e.target.value);
                setFormPoinPelanggaran(val);
                const tot = formCurrentStudentPoints + val;
                setFormTotalPoin(tot);
                if (tot >= 100) setFormTahapSanksi('Dikeluarkan');
                else if (tot >= 81) setFormTahapSanksi('SP3');
                else if (tot >= 51) setFormTahapSanksi('SP2');
                else if (tot >= 31) setFormTahapSanksi('SP1');
                else setFormTahapSanksi('Peringatan');
              }}
              className="h-9 rounded-xl text-xs bg-white font-bold text-rose-600"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Akumulasi Total Poin</Label>
            <Input
              type="number"
              value={formTotalPoin}
              onChange={(e) => setFormTotalPoin(Number(e.target.value))}
              className="h-9 rounded-xl text-xs bg-white font-black text-rose-700"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Tahap Sanksi</Label>
            <Select value={formTahapSanksi} onValueChange={(val: any) => setFormTahapSanksi(val)}>
              <SelectTrigger className="h-9 rounded-xl text-xs bg-white font-black">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Peringatan">Peringatan (10-30 Poin)</SelectItem>
                <SelectItem value="SP1">SP 1 (31-50 Poin)</SelectItem>
                <SelectItem value="SP2">SP 2 (51-80 Poin)</SelectItem>
                <SelectItem value="SP3">SP 3 (81-90 Poin)</SelectItem>
                <SelectItem value="Dikeluarkan">Dikeluarkan (100 Poin)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* ── STEP 3: MASA SKORSING & PERTEMUAN WALI ──────────────────── */}
      <div className="space-y-3">
        <Label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <Calendar className="h-4 w-4 text-emerald-600" />
          3. Masa Skorsing & Agenda Pertemuan Orang Tua
        </Label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold text-slate-600">Skorsing Mulai</Label>
            <Input
              value={formTanggalMulai}
              onChange={(e) => setFormTanggalMulai(e.target.value)}
              placeholder="Contoh: 12 Agustus 2025"
              className="h-9 rounded-xl text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold text-slate-600">Skorsing Selesai</Label>
            <Input
              value={formTanggalSelesai}
              onChange={(e) => setFormTanggalSelesai(e.target.value)}
              placeholder="Contoh: 19 Agustus 2025"
              className="h-9 rounded-xl text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold text-slate-600">Tgl Pertemuan Wali</Label>
            <Input
              value={formTanggalPertemuan}
              onChange={(e) => setFormTanggalPertemuan(e.target.value)}
              placeholder="Contoh: 12 Agustus 2025"
              className="h-9 rounded-xl text-xs"
            />
          </div>
        </div>
      </div>

      {/* ── STEP 4: DATA WALI & PETUGAS PEMBINA ─────────────────────── */}
      <div className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/80 space-y-3">
        <Label className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <Phone className="h-4 w-4 text-emerald-600" />
          4. Data Orang Tua / Wali & Pejabat Pondok
        </Label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">Nama Orang Tua / Wali</Label>
            <Input
              value={formNamaWali}
              onChange={(e) => setFormNamaWali(e.target.value)}
              placeholder="Nama Ayah / Ibu / Wali"
              className="h-9 rounded-xl text-xs bg-white"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] font-semibold">No HP / WhatsApp Wali</Label>
            <Input
              value={formHpWali}
              onChange={(e) => setFormHpWali(e.target.value)}
              placeholder="0812-xxxx-xxxx"
              className="h-9 rounded-xl text-xs bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-semibold">Nama Asrama Santri</Label>
              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">Auto</span>
            </div>
            <Input
              value={formAsrama}
              onChange={(e) => setFormAsrama(e.target.value)}
              placeholder="Contoh: Asrama Abu Bakar / Non-Asrama"
              className="h-9 rounded-xl text-xs bg-white font-medium"
            />
            {/* Dynamic Asrama Badges directly from RTDB */}
            {asramaList.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {asramaList.map((a) => {
                  const dormName = a.name.startsWith('Asrama') ? a.name : `Asrama ${a.name}`;
                  const isSelected = formAsrama.toLowerCase() === dormName.toLowerCase() || formAsrama.toLowerCase() === a.name.toLowerCase();
                  return (
                    <button
                      key={a.id || a.name}
                      type="button"
                      onClick={() => {
                        setFormAsrama(dormName);
                        if (a.musyrif && a.musyrif.trim() !== '-') {
                          const m = a.musyrif.trim();
                          setFormNamaMusyrif(/^(ustadz|ustaz|ust|akh|ustadzah|usth)\.?\s+/i.test(m) ? m : `Ustadz ${m}`);
                        } else {
                          setFormNamaMusyrif('-');
                        }
                      }}
                      className={`text-[9px] px-1.5 py-0.5 rounded border transition-all ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-700 font-bold'
                          : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {a.name.replace(/^Asrama\s+/i, '')}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setFormAsrama('Non-Asrama');
                    setFormNamaMusyrif('-');
                  }}
                  className={`text-[9px] px-1.5 py-0.5 rounded border transition-all ${
                    formAsrama === 'Non-Asrama'
                      ? 'bg-emerald-600 text-white border-emerald-700 font-bold'
                      : 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  Non-Asrama
                </button>
              </div>
            )}
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-semibold">Musyrif Asrama</Label>
              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">Auto</span>
            </div>
            <Input
              value={formNamaMusyrif}
              onChange={(e) => setFormNamaMusyrif(e.target.value)}
              placeholder="Nama Musyrif Asrama"
              className="h-9 rounded-xl text-xs bg-white font-medium"
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-semibold">Kepala Lembaga</Label>
              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">Auto</span>
            </div>
            <Input
              value={formNamaKepsek}
              onChange={(e) => setFormNamaKepsek(e.target.value)}
              placeholder="Nama Kepala Sekolah"
              className="h-9 rounded-xl text-xs bg-white font-bold"
            />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* ── HEADER BANNER ─────────────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gradient-to-r from-emerald-900 via-[#1B4332] to-[#067A57] p-6 rounded-3xl text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-2.5 mb-1.5">
            <span className="p-2 bg-white/10 rounded-2xl backdrop-blur-sm border border-white/10">
              <Archive className="h-5 w-5 text-emerald-300" />
            </span>
            <h2 className="text-xl font-black tracking-tight">Arsip & Dokumen Sanksi Santri</h2>
          </div>
          <p className="text-xs text-emerald-100/80 max-w-xl">
            Pencatatan dan pengarsipan sanksi skorsing terpadu. Dokumen resmi Word (.docx) terisi otomatis lengkap dengan kop surat resmi Ponpes Islamic Centre At-Tauhid.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10 w-full lg:w-auto">
          {/* Quick Stats Badges */}
          <div className="flex items-center gap-2 bg-black/20 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/10 text-xs">
            <span className="text-emerald-200">Total: <strong>{stats.total}</strong></span>
            <span className="text-white/30">•</span>
            <span className="text-amber-300">SP1: <strong>{stats.sp1}</strong></span>
            <span className="text-white/30">•</span>
            <span className="text-orange-300">SP2: <strong>{stats.sp2}</strong></span>
            <span className="text-white/30">•</span>
            <span className="text-rose-300">SP3: <strong>{stats.sp3}</strong></span>
          </div>

          {isAuthorized && (
            <Button
              onClick={handleOpenCreateModal}
              className="bg-white text-emerald-900 hover:bg-emerald-50 font-extrabold gap-2 shadow-md rounded-2xl h-11 px-5 text-xs transition-all hover:scale-[1.02] shrink-0"
            >
              <PlusCircle className="h-4 w-4 text-emerald-700" />
              Catat & Buat Berkas Sanksi
            </Button>
          )}
        </div>
      </div>

      {/* ── FILTER LEMBAGA TABS ───────────────────────────────────────────── */}
      <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {visibleLembagaTabs.map((lem) => {
            const isActive = selectedLembaga === lem;
            return (
              <button
                key={lem}
                onClick={() => setSelectedLembaga(lem)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1.5",
                  isActive
                    ? "bg-[#067A57] text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                )}
              >
                <School className="h-3.5 w-3.5" />
                {lem}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── SEARCH & STAGE FILTER BAR ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Cari nama santri, NIS, kelas, jenis pelanggaran, atau nama orang tua..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-9 h-11 bg-white dark:bg-slate-900 rounded-2xl border-slate-200 dark:border-slate-800 text-xs shadow-sm"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <Select value={filterTahap} onValueChange={setFilterTahap}>
          <SelectTrigger className="w-full sm:w-48 h-11 bg-white dark:bg-slate-900 rounded-2xl border-slate-200 dark:border-slate-800 text-xs shadow-sm font-semibold">
            <SelectValue placeholder="Semua Tahap Sanksi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Tahap Sanksi</SelectItem>
            <SelectItem value="SP1">SP 1 (31-50 Poin)</SelectItem>
            <SelectItem value="SP2">SP 2 (51-80 Poin)</SelectItem>
            <SelectItem value="SP3">SP 3 (81-90 Poin)</SelectItem>
            <SelectItem value="Dikeluarkan">Dikeluarkan (100 Poin)</SelectItem>
            <SelectItem value="Peringatan">Peringatan</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ── LIST ARSIP SANKSI ─────────────────────────────────────────────── */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <Loader2 className="h-9 w-9 animate-spin mx-auto mb-3 text-emerald-600" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Memuat data arsip sanksi...</p>
        </div>
      ) : filteredArchives.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200 dark:border-slate-800 p-16 text-center rounded-3xl bg-white/60 dark:bg-slate-900/40">
          <Archive className="h-14 w-14 text-slate-500 dark:text-slate-400 mx-auto mb-3" />
          <h3 className="font-bold text-base text-slate-700 dark:text-slate-200">
            {searchQuery || selectedLembaga !== 'SEMUA' || filterTahap !== 'all'
              ? 'Tidak Ada Arsip yang Sesuai'
              : 'Belum Ada Arsip Sanksi'}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5">
            {searchQuery || selectedLembaga !== 'SEMUA' || filterTahap !== 'all'
              ? 'Coba ubah kata kunci pencarian atau sesuaikan filter lembaga & tahap sanksi.'
              : 'Klik tombol "Catat & Buat Berkas Sanksi" di atas untuk membuat dokumen resmi sanksi santri.'}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredArchives.map((item) => {
            const inst = formatInstitution(item.tingkat);
            return (
              <Card
                key={item.id}
                className="border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:shadow-md transition-all rounded-3xl overflow-hidden flex flex-col justify-between"
              >
                <CardHeader className="p-5 pb-3 bg-gradient-to-b from-slate-50/70 to-transparent dark:from-slate-800/30">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span className="font-black text-base text-slate-800 dark:text-slate-100 truncate">
                          {item.namaSantri}
                        </span>
                        <Badge variant="outline" className={getBadgeColor(item.tahapSanksi)}>
                          {item.tahapSanksi}
                        </Badge>
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                        <span className="font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-md text-[11px] text-slate-700 dark:text-slate-300">
                          {inst || item.tingkat}
                        </span>
                        <span>Kelas {item.kelas}</span>
                        {item.nis && (
                          <>
                            <span>•</span>
                            <span>NIS: {item.nis}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <div 
                        className="text-xs font-black text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 rounded-xl border border-rose-200/50 dark:border-rose-900/40"
                        title="Akumulasi total poin santri saat surat sanksi ini diterbitkan"
                      >
                        {item.totalPoin} Poin Saat Sanksi
                      </div>
                      {(() => {
                        const details = studentDetailsMap?.get(item.namaSantri);
                        if (!details || typeof details.points !== 'number') return null;
                        const livePts = details.points;
                        const isDifferent = livePts !== item.totalPoin;
                        return (
                          <div 
                            className={cn(
                              "text-[10px] font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1",
                              isDifferent ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/60" : "text-slate-500 bg-slate-50 dark:bg-slate-800/40 border-slate-200/60"
                            )}
                            title="Total poin aktif santri saat ini di sistem (setelah reward/perubahan terbaru)"
                          >
                            <span>Poin Aktif:</span>
                            <span className="font-extrabold">{livePts}</span>
                            {isDifferent && <Sparkles className="h-3 w-3 text-emerald-500" />}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-5 pt-0 space-y-3.5">
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-2xl text-xs space-y-2 border border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="font-bold text-slate-700 dark:text-slate-300">Pelanggaran: </span>
                      <span className="text-slate-600 dark:text-slate-400">{item.jenisPelanggaran}</span>
                    </div>
                    {item.kronologi && (
                      <div className="text-slate-500 dark:text-slate-400 text-[11px] italic bg-white dark:bg-slate-900/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800 line-clamp-2">
                        "{item.kronologi}"
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span>Skorsing: {item.tanggalSkorsingMulai} s.d. {item.tanggalSkorsingSelesai}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <span className="truncate max-w-[200px]">Wali: <strong>{item.namaWali || '-'}</strong> ({item.hpWali || '-'})</span>
                    <span className="shrink-0">
                      {item.createdAt ? format(new Date(item.createdAt), 'dd MMM yyyy', { locale: idLocale }) : '-'}
                    </span>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button
                      onClick={() => handleDownloadZip(item)}
                      disabled={downloadingId === item.id}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-10 rounded-2xl gap-2 font-bold shadow-sm transition-all"
                    >
                      {downloadingId === item.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <FileDown className="h-4 w-4" />
                      )}
                      Download Berkas (ZIP)
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedArchive(item);
                        setIsDetailOpen(true);
                      }}
                      className="h-10 px-3.5 rounded-2xl text-slate-600 hover:text-slate-900 dark:text-slate-300 hover:bg-slate-100"
                      title="Lihat Detail"
                    >
                      <Eye className="h-4 w-4" />
                    </Button>

                    {isAuthorized && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEditModal(item)}
                        className="h-10 px-3.5 rounded-2xl text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                        title="Edit Data Surat Sanksi"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}

                    {isAuthorized && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => item.id && handleDeleteArchive(item.id, item.namaSantri)}
                        className="h-10 px-3.5 text-rose-600 hover:bg-rose-50 hover:text-rose-700 rounded-2xl"
                        title="Hapus Arsip"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ── CREATE ARCHIVE DIALOG ─────────────────────────────────────────── */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl p-6 sm:p-7">
          <DialogHeader>
            <DialogTitle className="text-lg font-black flex items-center gap-2.5 text-slate-800 dark:text-slate-100">
              <span className="p-2 bg-emerald-100 dark:bg-emerald-950/60 rounded-xl text-emerald-800 dark:text-emerald-300">
                <Archive className="h-5 w-5" />
              </span>
              Pencatatan & Pembuatan Berkas Sanksi Santri
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Pilih santri dan lengkapi detail pelanggaran. Dokumen Word (SK Sanksi, Form Tugas Pembinaan, Berita Acara, dan Surat Pernyataan) akan dibuat otomatis dengan kop surat resmi.
            </DialogDescription>
          </DialogHeader>

          {renderFormContent(false)}

          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              onClick={() => setIsCreateOpen(false)}
              disabled={isSubmitting}
              className="rounded-2xl h-11 text-xs font-semibold"
            >
              Batal
            </Button>
            <Button
              onClick={() => handleSaveArchive(false)}
              disabled={isSubmitting}
              variant="secondary"
              className="rounded-2xl h-11 text-xs font-bold"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Simpan Arsip Saja'}
            </Button>
            <Button
              onClick={() => handleSaveArchive(true)}
              disabled={isSubmitting}
              className="bg-[#067A57] hover:bg-[#056346] text-white rounded-2xl h-11 text-xs font-bold gap-2 shadow-md"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Simpan & Unduh Berkas ZIP
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── EDIT ARCHIVE DIALOG ───────────────────────────────────────────── */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl p-6 sm:p-7">
          <DialogHeader>
            <DialogTitle className="text-lg font-black flex items-center gap-2.5 text-slate-800 dark:text-slate-100">
              <span className="p-2 bg-emerald-100 dark:bg-emerald-950/60 rounded-xl text-emerald-800 dark:text-emerald-300">
                <Pencil className="h-5 w-5" />
              </span>
              Edit Data Berkas Sanksi: {formNamaSantri}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Perbarui rincian pelanggaran, masa skorsing, atau data wali. Dokumen Word akan diperbarui sesuai data terbaru.
            </DialogDescription>
          </DialogHeader>

          {renderFormContent(true)}

          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              onClick={() => setIsEditOpen(false)}
              disabled={isSubmitting}
              className="rounded-2xl h-11 text-xs font-semibold"
            >
              Batal
            </Button>
            <Button
              onClick={() => handleUpdateArchive(false)}
              disabled={isSubmitting}
              variant="secondary"
              className="rounded-2xl h-11 text-xs font-bold"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Simpan Perubahan'}
            </Button>
            <Button
              onClick={() => handleUpdateArchive(true)}
              disabled={isSubmitting}
              className="bg-[#067A57] hover:bg-[#056346] text-white rounded-2xl h-11 text-xs font-bold gap-2 shadow-md"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              Simpan & Unduh Berkas ZIP Baru
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── DETAIL PREVIEW DIALOG ─────────────────────────────────────────── */}
      {selectedArchive && (
        <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
          <DialogContent className="max-w-lg rounded-3xl p-6 sm:p-7">
            <DialogHeader>
              <DialogTitle className="text-base font-black flex items-center justify-between">
                <span>Rincian Berkas Sanksi Santri</span>
                <Badge variant="outline" className={getBadgeColor(selectedArchive.tahapSanksi)}>
                  {selectedArchive.tahapSanksi}
                </Badge>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-3.5 text-xs py-2">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl space-y-1">
                <div className="font-black text-base text-slate-800 dark:text-slate-100">{selectedArchive.namaSantri}</div>
                <div className="text-slate-500 font-medium">
                  {formatInstitution(selectedArchive.tingkat)} • Kelas {selectedArchive.kelas} • NIS: {selectedArchive.nis || '-'}
                </div>
              </div>

              <div className="space-y-2 p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div><strong className="text-slate-700 dark:text-slate-300">Pelanggaran:</strong> <span className="text-slate-600 dark:text-slate-400">{selectedArchive.jenisPelanggaran}</span></div>
                {selectedArchive.kronologi && (
                  <div><strong className="text-slate-700 dark:text-slate-300">Kronologi:</strong> <span className="text-slate-500 italic">"{selectedArchive.kronologi}"</span></div>
                )}
                <div>
                  <strong className="text-slate-700 dark:text-slate-300">Akumulasi Poin Saat Sanksi:</strong>{' '}
                  <span className="text-rose-600 font-black">{selectedArchive.totalPoin} Poin</span>
                  {(() => {
                    const details = studentDetailsMap?.get(selectedArchive.namaSantri);
                    if (!details || typeof details.points !== 'number') return null;
                    return (
                      <span className="ml-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                        (Poin Aktif Santri: {details.points} Poin)
                      </span>
                    );
                  })()}
                </div>
                <div><strong className="text-slate-700 dark:text-slate-300">Masa Skorsing:</strong> <span className="text-amber-700 dark:text-amber-400 font-bold">{selectedArchive.tanggalSkorsingMulai} s.d. {selectedArchive.tanggalSkorsingSelesai}</span></div>
                <div>
                  <strong className="text-slate-700 dark:text-slate-300">Asrama / Musyrif:</strong>{' '}
                  {(() => {
                    const details = studentDetailsMap?.get(selectedArchive.namaSantri);
                    let dorm = selectedArchive.asrama;
                    let mus = selectedArchive.namaMusyrif;
                    if (!dorm || dorm === 'Asrama Pondok' || (dorm === 'Non-Asrama' && details?.dormitory && details.dormitory !== 'Non Asrama')) {
                      const res = resolveStudentAsramaAndMusyrif(details, asramaList);
                      dorm = res.asrama;
                      if (!mus || mus.toLowerCase().includes('pembina') || (res.musyrif && res.musyrif !== '-' && res.musyrif !== 'Musyrif Asrama')) {
                        mus = res.musyrif;
                      }
                    }
                    return formatAsramaDanMusyrif(dorm, mus, selectedArchive.tingkat);
                  })()}
                </div>
                <div><strong className="text-slate-700 dark:text-slate-300">Kepala Lembaga:</strong> {resolveKepalaSekolah(selectedArchive.tingkat, selectedArchive.namaKepalaSekolah)}</div>
              </div>

              <div className="text-[11px] text-slate-400 px-1">
                Diarsipkan oleh <strong>{selectedArchive.createdByName || 'Petugas'}</strong> pada{' '}
                {selectedArchive.createdAt ? format(new Date(selectedArchive.createdAt), 'dd MMMM yyyy HH:mm', { locale: idLocale }) : '-'}
              </div>
            </div>

            <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setIsDetailOpen(false)}
                className="rounded-2xl text-xs h-10 font-semibold"
              >
                Tutup
              </Button>
              {isAuthorized && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsDetailOpen(false);
                    handleOpenEditModal(selectedArchive);
                  }}
                  className="rounded-2xl text-xs h-10 font-bold gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50 dark:border-emerald-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Surat
                </Button>
              )}
              <Button
                onClick={() => handleDownloadZip(selectedArchive)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs h-10 font-bold gap-2 shadow-md"
              >
                <FileDown className="h-4 w-4" />
                Unduh 4 Dokumen (ZIP)
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
