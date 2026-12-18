import React, { useState, useEffect, useMemo } from 'react';
import { 
  Santri, 
  StaffMusyrif, 
  LaporanMusyrif, 
  PelanggaranSantriItem,
  SantriPerhatianKhususItem
} from './types';
import { loadLaporanMusyrif, saveLaporanMusyrif, deleteLaporanMusyrif } from './utils/storage';
import { rencanaSinkronPelanggaran, buatIdPelanggaranBaris } from './utils/sinkronPelanggaran';
import { buatItemPerhatianKhusus, hitungSantriPerhatianKhusus } from './utils/perhatianKhusus';
import { formatLaporanToText, copyToClipboard } from './utils/formatter';
import { tanggalLokalIso, bulanLokalIso } from './utils/tanggalLokal';
import {
  STATUS_KEHADIRAN_TERISI,
  statusKehadiranTerisi,
  hitungBelumDiisi,
  ringkasPresensiMusyrif,
} from './utils/presensiMusyrif';
import { DAFTAR_ASRAMA } from './data/initialData';

// ── Live Data Hooks & Services ──────────────────────────────────
import { useStudentData } from '@/hooks/useStudentData';
import { AdminDataService, AsramaData } from '@/services/adminDataService';
import { PedomanService, VioTypeParsed, defaultPedomanData } from '@/services/pedomanService';
import { LaporanMusyrifService } from '@/services/laporanMusyrifService';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useConfirm } from '@/components/layout';

import { 
  Printer, 
  Copy, 
  Check, 
  Share2, 
  Save, 
  Plus, 
  Trash2, 
  Search, 
  Sparkles, 
  History, 
  CheckCircle2, 
  X,
  Building,
  UserCheck,
  Lock,
  ShieldAlert,
  AlertCircle,
  Loader2,
  User as UserIcon
} from 'lucide-react';

// ── Helper: Valid 7 Asrama Filter (103 Santri Boarding) ─────────
const VALID_7_DORMS = ['ali', 'umar', 'ustman', 'utsman', 'abu bakar', "sa'ad", 'saad', "sa'id", 'said', 'zaid'];

function isSantri7Asrama(student: any): boolean {
  const tingkat = (student.tingkat || '').toUpperCase().trim();
  if (tingkat === 'SDITA' || tingkat === 'SD') return false;

  const dorm = (student.dormitory || student.asrama || '').toLowerCase().trim();
  if (!dorm || dorm === 'non asrama' || dorm === 'asrama' || dorm === 'none' || dorm === '-') return false;

  return VALID_7_DORMS.some(v => dorm.includes(v));
}

function formatAsramaName(rawDorm: string): string {
  const d = (rawDorm || '').trim();
  if (!d) return '';
  if (d.toLowerCase().startsWith('asrama')) return d;
  return `Asrama ${d}`;
}

function cariSantri(santriList: Santri[], query: string): Santri[] {
  const q = query.toLowerCase().trim();
  if (!q) return santriList.slice(0, 15);
  return santriList
    .filter((s) =>
      s.nama.toLowerCase().includes(q) ||
      s.kelas.toLowerCase().includes(q) ||
      s.asrama.toLowerCase().includes(q)
    )
    .slice(0, 20);
}

export default function LaporanMusyrifApp() {
  const navigate = useNavigate();
  const confirm = useConfirm();

  // ── Auth & Authorization ───────────────────────────────────────
  const { currentUser, loading: authLoading } = useAuth();

  // ── Live Data Queries ─────────────────────────────────────────
  const { students: allStudentsList } = useStudentData();
  const { authorizedStaffList } = useAuthorizedStaff();
  const [asramaList, setAsramaList] = useState<AsramaData[]>([]);
  const [pedomanViolations, setPedomanViolations] = useState<VioTypeParsed[]>([]);

  useEffect(() => {
    const unsubAsrama = AdminDataService.subscribeToAsrama((data) => {
      setAsramaList(data);
    });

    // Initialize from default data
    const initialBab5 = defaultPedomanData?.bab?.find((b) => b.id === 'bab5') || defaultPedomanData?.bab?.[4];
    if (initialBab5) {
      setPedomanViolations(PedomanService.parseViolations(initialBab5));
    }

    // Subscribe to RTDB
    const unsubPedoman = PedomanService.subscribeToPedoman((data) => {
      const bab5 = data?.bab?.find((b) => b.id === 'bab5') || data?.bab?.[4] || defaultPedomanData?.bab?.[4];
      if (bab5) {
        setPedomanViolations(PedomanService.parseViolations(bab5));
      }
    });

    return () => {
      unsubAsrama();
      if (typeof unsubPedoman === 'function') unsubPedoman();
    };
  }, []);

  // ── Verifikasi Apakah Email Google Terdaftar Sebagai Staff/Musyrif ──
  const isStaffAuthorized = useMemo(() => {
    if (!currentUser) return false;
    const emailLower = (currentUser.email || '').toLowerCase().trim();
    
    // Check role / position in currentUser
    const userRole = ((currentUser as any).role || '').toLowerCase();
    const userPos = ((currentUser as any).position || '').toLowerCase();
    const userPositions = ((currentUser as any).positions || []).map((p: string) => (p || '').toLowerCase());
    
    const allowedRoles = ['admin', 'super_admin', 'staff', 'musyrif', 'admin_asrama', 'kesiswaan', 'kepala_sekolah', 'guru', 'pengasuhan'];
    if (allowedRoles.includes(userRole)) return true;

    if (
      userPos.includes('musyrif') || 
      userPos.includes('guru') || 
      userPos.includes('kesiswaan') || 
      userPos.includes('kepsek') || 
      userPos.includes('kepala sekolah') || 
      userPos.includes('mudir') || 
      userPos.includes('pimpinan') || 
      userPos.includes('koordinator') || 
      userPos.includes('pengasuhan') || 
      userPos.includes('ustadz')
    ) {
      return true;
    }

    if (userPositions.some((p: string) => p.includes('musyrif') || p.includes('guru') || p.includes('kesiswaan') || p.includes('pengasuhan') || p.includes('mudir') || p.includes('kepsek'))) {
      return true;
    }

    // Check authorizedStaffList (D1 authorized_staff)
    const inStaffList = (authorizedStaffList || []).some(
      s => (s.email || '').toLowerCase().trim() === emailLower
    );
    if (inStaffList) return true;

    // Check asrama list musyrif names
    const userDisplay = (currentUser.displayName || '').toLowerCase().trim();
    const inAsrama = (asramaList || []).some(a => {
      const musyrifName = (a.musyrif || '').toLowerCase().trim();
      return musyrifName && (userDisplay.includes(musyrifName) || musyrifName.includes(userDisplay));
    });
    if (inAsrama) return true;

    return false;
  }, [currentUser, authorizedStaffList, asramaList]);

  // ── Derived: Daftar 103 Santri 7 Asrama ───────────────────────
  const santriList: Santri[] = useMemo(() => {
    return (allStudentsList || [])
      .filter(isSantri7Asrama)
      .map((st: any) => ({
        id: st.id || st.nis || `${Date.now()}-${Math.random()}`,
        nis: st.nis || '',
        nama: st.name || st.nama || '',
        kelas: st.kelas || st.tingkat || '',
        asrama: formatAsramaName(st.dormitory || st.asrama || ''),
        kamar: st.kamar || ''
      }));
  }, [allStudentsList]);

  // ── Derived: Daftar Staff/Musyrif (Bebas Duplikat) ────────────
  const staffList: StaffMusyrif[] = useMemo(() => {
    const list: StaffMusyrif[] = [];
    const seenIds = new Set<string>(); // Track by ID to avoid over-deduplication
    const seenNames = new Set<string>(); // Track by normalized name to dedupe across sources

    // Helper: Normalize nama untuk deduplication
    const normalizeName = (name: string): string => {
      return (name || '')
        .toLowerCase()
        .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd)\.?\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();
    };

    // 1. Ambil Musyrif dari Manajemen Asrama (sumber utama)
    asramaList
      .filter(a => a.isActive && a.musyrif)
      .forEach(a => {
        const rawName = a.musyrif.trim();
        const normalized = normalizeName(rawName);
        if (seenNames.has(normalized)) return; // Skip duplicate name

        const staffId = `asrama-${a.id}`;
        if (!seenIds.has(staffId)) {
          seenIds.add(staffId);
          seenNames.add(normalized);
          const formattedName = rawName.startsWith('Ust') ? rawName : `Ustadz ${rawName}`;
          list.push({
            id: staffId,
            nama: formattedName,
            peran: 'Musyrif Asrama',
            asramaBinaan: formatAsramaName(a.name),
            status: 'Aktif'
          });
        }
      });

    // 2. Ambil dari Authorized Staff - filter yang punya role musyrif/pengasuhan/kesiswaan
    (authorizedStaffList || []).forEach(staff => {
      const pos = (staff.position || '').toLowerCase();
      const role = (staff.role || '').toLowerCase();
      
      // Include if position or role indicates musyrif-related duties
      const isMusyrifRole = 
        pos.includes('musyrif') || 
        pos.includes('koordinator') || 
        pos.includes('pengasuhan') || 
        pos.includes('kesiswaan') ||
        role === 'musyrif' ||
        role === 'admin_asrama';
      
      // Also include if they have assignedDormitory
      const hasDormitory = !!staff.assignedDormitory;
      
      if ((isMusyrifRole || hasDormitory) && staff.name) {
        const rawName = staff.name.trim();
        const normalized = normalizeName(rawName);
        
        // Skip jika nama sudah ada (dari sumber asrama)
        if (seenNames.has(normalized)) return;
        
        const staffId = staff.id || staff.email || staff.name;
        
        if (!seenIds.has(staffId)) {
          seenIds.add(staffId);
          seenNames.add(normalized);
          const matchedAsrama = asramaList.find(a => 
            a.musyrif && (staff.name.toLowerCase().includes(a.musyrif.toLowerCase()) || a.musyrif.toLowerCase().includes(staff.name.toLowerCase()))
          );
          const formattedName = rawName.startsWith('Ust') ? rawName : `Ustadz ${rawName}`;
          list.push({
            id: staffId,
            nama: formattedName,
            peran: pos.includes('koordinator') || role === 'kesiswaan' ? 'Koordinator Musyrif' : 'Musyrif Asrama',
            asramaBinaan: matchedAsrama ? formatAsramaName(matchedAsrama.name) : (staff.assignedDormitory ? formatAsramaName(staff.assignedDormitory) : ''),
            status: 'Aktif'
          });
        }
      }
    });

    return list;
  }, [asramaList, authorizedStaffList]);

  // ── Derived: Daftar Asrama ────────────────────────────────────
  const daftarAsramaLive: string[] = useMemo(() => {
    const names = asramaList.filter(a => a.isActive).map(a => formatAsramaName(a.name));
    return names.length > 0 ? [...names, 'Semua Asrama / Gabungan'] : DAFTAR_ASRAMA;
  }, [asramaList]);

  // ── State Form Laporan (arsip tersimpan di D1) ────────────────
  const [savedLaporanList, setSavedLaporanList] = useState<LaporanMusyrif[]>([]);
  const [isLoadingLaporan, setIsLoadingLaporan] = useState(true);
  const [laporanError, setLaporanError] = useState<string | null>(null);

  const [currentLaporan, setCurrentLaporan] = useState<LaporanMusyrif>(() => ({
    id: `lap-${Date.now()}`,
    periode: bulanLokalIso(),
    tanggal: tanggalLokalIso(),
    koordinatorId: '',
    namaKoordinator: '',
    asramaGedung: 'Semua Asrama / Gabungan',
    kehadiranMusyrifTeks: '',
    kehadiranMusyrifDetail: [],
    pelanggaranSantri: [],
    santriPerhatianKhususTeks: '',
    santriPerhatianKhususItems: [],
    masalahAsrama: '',
    evaluasiMusyrifTeks: '',
    evaluasiMusyrifItems: [],
    rekomendasi: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }));

  // UI States
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedWA, setCopiedWA] = useState(false);
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Active Violation Picker Modal state
  const [activeViolationIndex, setActiveViolationIndex] = useState<number | null>(null);
  const [violationSearchQuery, setViolationSearchQuery] = useState('');
  const [selectedVioCategory, setSelectedVioCategory] = useState<string>('Semua');

  // Active Santri Picker Dropdown state
  const [activeSantriIndex, setActiveSantriIndex] = useState<number | null>(null);
  const [santriSearchQuery, setSantriSearchQuery] = useState('');
  const [activePerhatianIndex, setActivePerhatianIndex] = useState<number | null>(null);
  const [perhatianSearchQuery, setPerhatianSearchQuery] = useState('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const muatArsipLaporan = async () => {
    setIsLoadingLaporan(true);
    setLaporanError(null);
    try {
      const list = await loadLaporanMusyrif();
      setSavedLaporanList(list);
      if (list.length > 0) setCurrentLaporan(list[0]);
    } catch (err) {
      console.error('Gagal memuat arsip laporan musyrif:', err);
      setLaporanError((err as Error).message || 'Gagal memuat arsip laporan dari server.');
    } finally {
      setIsLoadingLaporan(false);
    }
  };

  useEffect(() => {
    if (!currentUser || !isStaffAuthorized) return;
    void muatArsipLaporan();
  }, [currentUser, isStaffAuthorized]);

  // Sync default staff presence when staffList loads
  useEffect(() => {
    if (isLoadingLaporan) return;
    if (staffList.length > 0 && (!currentLaporan.kehadiranMusyrifDetail || currentLaporan.kehadiranMusyrifDetail.length === 0)) {
      setCurrentLaporan(prev => ({
        ...prev,
        kehadiranMusyrifDetail: staffList.map(st => ({
          staffId: st.id,
          nama: st.nama,
          peran: st.peran,
          status: 'Belum Diisi',
          keterangan: '',
          asrama: st.asramaBinaan || ''
        }))
      }));
    }
  }, [staffList, isLoadingLaporan]);

  // ── Actions ───────────────────────────────────────────────────
  const handleSaveLaporan = async (): Promise<boolean> => {
    if (isSaving) return false;
    setIsSaving(true);
    let dibuatCount = 0;
    let diperbaruiCount = 0;
    let dicabutCount = 0;
    let syncErrorCount = 0;

    try {
      // 1. Sinkronkan pelanggaran dua arah ke database pusat: baris baru dicatat,
      //    baris tersinkron ditulis ulang (edit ikut ke poin), baris yang dihapus ditarik poinnya.
      const updatedViolations = [...(currentLaporan.pelanggaranSantri || [])];
      const laporanTersimpan = savedLaporanList.find((l) => l.id === currentLaporan.id) || null;
      const rencana = rencanaSinkronPelanggaran(laporanTersimpan, updatedViolations);

      for (const c of rencana.dicabut) {
        try {
          await LaporanMusyrifService.removeViolationFromCentralDB(c.docId);
          dicabutCount++;
        } catch (err) {
          console.error('Gagal menarik pelanggaran dari database pusat:', c.rowId, err);
          showToast('Gagal menarik poin pelanggaran yang dihapus dari database pusat. Laporan belum disimpan — coba lagi.');
          return false;
        }
      }

      for (const aksi of rencana.ditulis) {
        const v = aksi.row;
        const studentName = (v.namaSantri || '').trim();
        const vioName = (v.pelanggaran || '').trim();

        try {
          const targetStudent = allStudentsList?.find(s =>
            (v.santriId && (s.id === v.santriId || s.nis === v.santriId)) ||
            (s.nama && s.nama.toLowerCase().trim() === studentName.toLowerCase())
          );

          const pencatat = {
            uid: currentUser?.uid || '',
            name: currentLaporan.namaKoordinator || currentUser?.displayName || 'Koordinator Musyrif'
          };

          const studentDetails = {
            id: targetStudent?.id || v.santriId || '',
            points: targetStudent?.points || 0,
            tingkat: targetStudent?.tingkat || '',
            lembaga: targetStudent?.lembaga || targetStudent?.tingkat || ''
          };

          const docId = await LaporanMusyrifService.terapkanPelanggaranKePusat(
            aksi.mode,
            aksi.docId,
            {
              id: v.id,
              studentId: v.santriId || '',
              nama: studentName,
              kelas: v.kelas || targetStudent?.kelas || '',
              asrama: v.asrama || targetStudent?.dormitory || targetStudent?.asrama || '',
              pelanggaran: vioName,
              kategori: v.kategori || '',
              tindakan: v.tindakan || '',
              status: v.status || 'Dalam Pembinaan',
              points: typeof v.points === 'number' ? v.points : 1,
              tanggalPelanggaran: v.tanggal || currentLaporan.tanggal || tanggalLokalIso()
            },
            pencatat,
            studentDetails
          );

          updatedViolations[aksi.index] = {
            ...v,
            syncedToPelanggaran: true,
            pelanggaranDocId: docId
          };
          if (aksi.mode === 'baru') dibuatCount++;
          else diperbaruiCount++;
        } catch (err) {
          console.error('Error auto-syncing violation for:', studentName, err);
          syncErrorCount++;
        }
      }

      // 2. Simpan laporan ke D1 (termasuk status sync terbaru)
      const updated = { 
        ...currentLaporan, 
        pelanggaranSantri: updatedViolations,
        updatedAt: new Date().toISOString() 
      };

      const existingIdx = savedLaporanList.findIndex((l) => l.id === updated.id);
      let newList: LaporanMusyrif[];
      if (existingIdx >= 0) {
        newList = savedLaporanList.map((l, i) => (i === existingIdx ? updated : l));
      } else {
        newList = [updated, ...savedLaporanList];
      }
      await saveLaporanMusyrif(updated);
      setCurrentLaporan(updated);
      setSavedLaporanList(newList);

      const bagianPoin: string[] = [];
      if (dibuatCount > 0) bagianPoin.push(`${dibuatCount} pelanggaran disinkronkan ke poin santri`);
      if (diperbaruiCount > 0) bagianPoin.push(`${diperbaruiCount} pelanggaran diperbarui di poin santri`);
      if (dicabutCount > 0) bagianPoin.push(`${dicabutCount} pelanggaran ditarik dari poin santri`);

      if (syncErrorCount > 0) {
        showToast(bagianPoin.length > 0
          ? `Laporan disimpan; ${bagianPoin.join(', ')}, namun ${syncErrorCount} gagal terhubung ke database pusat.`
          : 'Laporan disimpan, namun ada pelanggaran yang gagal terhubung ke database pusat.');
      } else if (bagianPoin.length > 0) {
        showToast(`Alhamdulillah! Laporan disimpan & ${bagianPoin.join(', ')}.`);
      } else {
        showToast('Laporan berhasil disimpan!');
      }
      return true;
    } catch (err) {
      console.error('Error menyimpan laporan musyrif:', err);
      showToast('Gagal menyimpan laporan ke server. Periksa koneksi lalu coba lagi.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleNewLaporan = async () => {
    const okBaru = await confirm({
      title: 'Mulai laporan baru?',
      description: 'Laporan saat ini akan disimpan lebih dulu.',
      confirmLabel: 'Mulai Baru',
    });
    if (okBaru) {
      const tersimpan = await handleSaveLaporan();
      if (!tersimpan) return;
      const defaultKoordinator = staffList.find(s => s.peran === 'Koordinator Musyrif') || staffList[0];
      const newLap: LaporanMusyrif = {
        id: `lap-${Date.now()}`,
        periode: bulanLokalIso(),
        tanggal: tanggalLokalIso(),
        koordinatorId: defaultKoordinator ? defaultKoordinator.id : '',
        namaKoordinator: defaultKoordinator ? defaultKoordinator.nama : '',
        asramaGedung: daftarAsramaLive[0] || 'Semua Asrama / Gabungan',
        kehadiranMusyrifTeks: '',
        kehadiranMusyrifDetail: staffList.map(st => ({
          staffId: st.id,
          nama: st.nama,
          peran: st.peran,
          status: 'Belum Diisi',
          keterangan: '',
          asrama: st.asramaBinaan || ''
        })),
        pelanggaranSantri: [],
        santriPerhatianKhususTeks: '',
        santriPerhatianKhususItems: [],
        masalahAsrama: '',
        evaluasiMusyrifTeks: '',
        evaluasiMusyrifItems: [],
        rekomendasi: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      setCurrentLaporan(newLap);
      showToast('Form laporan baru siap diisi');
    }
  };

  const handleCopyWhatsApp = async () => {
    const text = formatLaporanToText(currentLaporan, true);
    const success = await copyToClipboard(text);
    if (success) {
      setCopiedWA(true);
      showToast('Format WhatsApp berhasil disalin!');
      setTimeout(() => setCopiedWA(false), 2500);
    }
  };

  const handleShareWhatsApp = () => {
    const text = formatLaporanToText(currentLaporan, true);
    const encoded = encodeURIComponent(text);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank', 'noopener,noreferrer');
  };

  const handlePrint = () => {
    window.print();
  };

  // ── Pelanggaran Handler ───────────────────────────────────────
  const handleAddViolation = () => {
    const newItem: PelanggaranSantriItem = {
      id: buatIdPelanggaranBaris(),
      santriId: '',
      namaSantri: '',
      kelas: '',
      pelanggaran: '',
      points: undefined,
      kategori: 'Ringan',
      tindakan: '',
      status: 'Baru',
      tanggal: tanggalLokalIso()
    };
    setCurrentLaporan({
      ...currentLaporan,
      pelanggaranSantri: [...currentLaporan.pelanggaranSantri, newItem]
    });
  };

  const handleRemoveViolation = (index: number) => {
    const updated = currentLaporan.pelanggaranSantri.filter((_, i) => i !== index);
    setCurrentLaporan({ ...currentLaporan, pelanggaranSantri: updated });
  };

  const handleUpdateViolation = (index: number, field: keyof PelanggaranSantriItem, value: any) => {
    const updated = [...currentLaporan.pelanggaranSantri];
    updated[index] = { ...updated[index], [field]: value };
    setCurrentLaporan({ ...currentLaporan, pelanggaranSantri: updated });
  };

  // Select Santri from Autocomplete
  const handleSelectSantri = (index: number, santri: Santri) => {
    const updated = [...currentLaporan.pelanggaranSantri];
    updated[index] = {
      ...updated[index],
      santriId: santri.id,
      namaSantri: santri.nama,
      kelas: santri.kelas || '',
      asrama: santri.asrama || ''
    };
    setCurrentLaporan({ ...currentLaporan, pelanggaranSantri: updated });
    setActiveSantriIndex(null);
    setSantriSearchQuery('');
  };

  // Select Violation from Buku Pedoman
  const handleSelectPedomanViolation = (index: number, vio: VioTypeParsed) => {
    const updated = [...currentLaporan.pelanggaranSantri];
    updated[index] = {
      ...updated[index],
      pelanggaran: vio.name,
      points: vio.points,
      kategori: (vio.category as any) || 'Ringan'
    };
    setCurrentLaporan({ ...currentLaporan, pelanggaranSantri: updated });
    setActiveViolationIndex(null);
    setViolationSearchQuery('');
  };

  // ── Santri Perlu Perhatian Khusus Handler ────────────────────
  const handleAddPerhatian = () => {
    setCurrentLaporan({
      ...currentLaporan,
      santriPerhatianKhususItems: [
        ...(currentLaporan.santriPerhatianKhususItems || []),
        buatItemPerhatianKhusus()
      ]
    });
  };

  const handleRemovePerhatian = (index: number) => {
    const updated = (currentLaporan.santriPerhatianKhususItems || []).filter((_, i) => i !== index);
    setCurrentLaporan({ ...currentLaporan, santriPerhatianKhususItems: updated });
  };

  const handleUpdatePerhatian = (index: number, field: keyof SantriPerhatianKhususItem, value: string) => {
    const updated = [...(currentLaporan.santriPerhatianKhususItems || [])];
    updated[index] = { ...updated[index], [field]: value };
    setCurrentLaporan({ ...currentLaporan, santriPerhatianKhususItems: updated });
  };

  const handleSelectSantriPerhatian = (index: number, santri: Santri) => {
    const updated = [...(currentLaporan.santriPerhatianKhususItems || [])];
    updated[index] = {
      ...updated[index],
      santriId: santri.id,
      namaSantri: santri.nama,
      kelas: santri.kelas || ''
    };
    setCurrentLaporan({ ...currentLaporan, santriPerhatianKhususItems: updated });
    setActivePerhatianIndex(null);
    setPerhatianSearchQuery('');
  };

  // Filtered Santri list for active search
  const filteredSantri = useMemo(() => {
    return cariSantri(santriList, santriSearchQuery);
  }, [santriList, santriSearchQuery]);

  const filteredSantriPerhatian = useMemo(() => {
    return cariSantri(santriList, perhatianSearchQuery);
  }, [santriList, perhatianSearchQuery]);

  // Filtered Pedoman Violations
  const filteredPedomanViolations = useMemo(() => {
    return pedomanViolations.filter(v => {
      const matchCat = selectedVioCategory === 'Semua' || v.category === selectedVioCategory;
      const matchQuery = !violationSearchQuery || 
        v.name.toLowerCase().includes(violationSearchQuery.toLowerCase()) ||
        v.id.toLowerCase().includes(violationSearchQuery.toLowerCase());
      return matchCat && matchQuery;
    });
  }, [pedomanViolations, selectedVioCategory, violationSearchQuery]);

  // Quick summary for Musyrif presence
  const handleGeneratePresensiSummary = () => {
    const details = currentLaporan.kehadiranMusyrifDetail || [];
    if (details.length === 0) {
      showToast('Belum ada daftar musyrif untuk dirangkum.');
      return;
    }
    const belumDiisi = hitungBelumDiisi(details);
    if (belumDiisi > 0) {
      showToast(`Masih ada ${belumDiisi} musyrif yang belum diisi presensinya.`);
      return;
    }
    const summary = ringkasPresensiMusyrif(details);
    if (!summary) return;
    setCurrentLaporan({ ...currentLaporan, kehadiranMusyrifTeks: summary });
    setShowRosterModal(false);
    showToast('Ringkasan presensi berhasil disinkronkan!');
  };

  // ── Auto-sync Musyrif Name to Current User ───────────────────
  useEffect(() => {
    if (isLoadingLaporan) return;
    if (currentUser && isStaffAuthorized && staffList.length > 0) {
      const userDisplay = (currentUser.displayName || '').toLowerCase().trim();
      const matched = staffList.find(s => {
        const cleanStaffName = s.nama.toLowerCase().replace(/^(ustadz|ust\.|ust)\s+/i, '').trim();
        return (cleanStaffName && userDisplay.includes(cleanStaffName)) || (cleanStaffName && cleanStaffName.includes(userDisplay));
      });

      if (matched && (!currentLaporan.namaKoordinator || currentLaporan.namaKoordinator === '')) {
        setCurrentLaporan(prev => ({
          ...prev,
          koordinatorId: matched.id,
          namaKoordinator: matched.nama,
          asramaGedung: matched.asramaBinaan || prev.asramaGedung || 'Semua Asrama / Gabungan'
        }));
      }
    }
  }, [currentUser, isStaffAuthorized, staffList, isLoadingLaporan]);

  // ── Render Guard 1: Loading Auth ─────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white font-sans">
        <Loader2 className="w-9 h-9 animate-spin text-emerald-400 mb-3" />
        <p className="text-sm font-medium text-slate-300">Memeriksa sesi login musyrif...</p>
      </div>
    );
  }

  // ── Render Guard 2: Not Logged In ────────────────────────────
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 font-sans selection:bg-emerald-200">
        <div className="max-w-sm w-full bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-center border border-slate-100">
          <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-emerald-700">
            <Lock className="w-7 h-7" />
          </div>

          <h1 className="text-lg font-black text-slate-800 tracking-tight mb-0.5">Laporan Musyrif</h1>
          <p className="text-[11px] text-slate-400 mb-5">Ponpes Islamic Centre At-Tauhid</p>

          <p className="text-xs text-slate-600 leading-relaxed">
            Sesi login belum aktif. Silakan masuk terlebih dahulu melalui halaman login SiPAKSa.
          </p>

          <button
            type="button"
            onClick={() => navigate('/login?redirect=%2Flaporan-musyrif')}
            className="mt-5 w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            Masuk ke SiPAKSa
          </button>
        </div>
      </div>
    );
  }

  // ── Render Guard 3: Logged In but Not Authorized ─────────────
  if (!isStaffAuthorized) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 font-sans selection:bg-emerald-200">
        <div className="max-w-sm w-full bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-center border border-slate-100">
          <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-amber-600">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-slate-800">Akses Terbatas</h2>
          <p className="text-[11px] text-slate-500 mt-1">{currentUser.email}</p>
          <p className="text-xs text-slate-600 mt-3 leading-relaxed">
            Akun ini belum terdaftar sebagai asatidzah atau musyrif. Hubungi Admin Pondok untuk aktivasi akun.
          </p>
          <button
            type="button"
            onClick={() => navigate('/home')}
            className="mt-5 w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl transition-all cursor-pointer"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  // ── Render Guard 4: Memuat arsip laporan dari server ─────────
  if (isLoadingLaporan) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-4 text-white font-sans">
        <Loader2 className="w-9 h-9 animate-spin text-emerald-400 mb-3" />
        <p className="text-sm font-medium text-slate-300">Memuat arsip laporan...</p>
      </div>
    );
  }

  const pelaporTerpilih = staffList.find((s) => s.nama === currentLaporan.namaKoordinator) || null;
  const perhatianItems = currentLaporan.santriPerhatianKhususItems || [];

  return (
    <div className="print-shell -m-3.5 md:-m-5 p-3.5 md:p-5 bg-background text-foreground font-sans selection:bg-emerald-100 selection:text-emerald-900 dark:selection:bg-emerald-500/30 dark:selection:text-emerald-200">
      
      {/* Custom Styles for Print */}
      <style>{`
        @media print {
          body { background-color: white !important; padding: 0 !important; margin: 0 !important; }
          .no-print { display: none !important; }
          /* Saat dicetak dari dalam kerangka SiPAKSa, sembunyikan sidebar & topbar aplikasi */
          [data-sidebar="sidebar"], .group.peer, header.sticky { display: none !important; }
          main { padding: 0 !important; }
          .print-shell { margin: 0 !important; padding: 0 !important; background: #ffffff !important; }
          .print-container { box-shadow: none !important; border: none !important; padding: 0 !important; max-width: 100% !important; margin: 0 !important; background: #ffffff !important; }
          .print-container form { background: #ffffff !important; border: none !important; box-shadow: none !important; }
          .print-container, .print-container * { color: #111111 !important; }
          input, textarea, select { border: none !important; border-bottom: 1px solid #ddd !important; resize: none !important; background: transparent !important; padding: 4px 0 !important; }
          textarea { overflow: hidden; height: auto; min-height: 35px; }
          .violation-item, .perhatian-item { border: 1px solid #eee !important; background: #fff !important; page-break-inside: avoid; }
        }
        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
      `}</style>

      {/* Main Content Form */}
      <main className="max-w-3xl mx-auto p-0 sm:p-2 print-container">

        {/* Toolbar halaman (inline di dalam kerangka SiPAKSa) */}
        {laporanError && (
          <div className="no-print mb-3 p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
            <span>Gagal memuat arsip dari server: {laporanError}</span>
            <button
              type="button"
              onClick={() => void muatArsipLaporan()}
              className="font-bold underline shrink-0"
            >
              Coba lagi
            </button>
          </div>
        )}
        <div className="no-print flex items-center justify-end gap-1.5 mb-3">
          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="px-2.5 py-1.5 bg-card hover:bg-muted text-foreground rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors border border-border"
            title="Buka Arsip Laporan"
          >
            <History className="w-3.5 h-3.5 text-emerald-600" />
            <span>Arsip</span>
            <span className="bg-muted text-muted-foreground text-[10px] px-1.5 py-0.5 rounded-full font-bold">
              {savedLaporanList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={handleNewLaporan}
            className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
            title="Mulai Laporan Baru"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Laporan Baru</span>
          </button>
        </div>

        {/* Printable Official Header (Only Visible When Printing) */}
        <div className="hidden print:block pb-4 mb-4 border-b border-gray-300">
          <h2 className="text-xl font-bold text-gray-900">Laporan Koordinator Musyrif Asrama</h2>
          <p className="text-xs text-gray-600">Ponpes Islamic Centre At-Tauhid Pangkalpinang</p>
          <div className="mt-2 text-xs text-gray-700">
            <span>Periode: <strong>{currentLaporan.periode || '-'}</strong></span> | 
            <span> Koordinator: <strong>{currentLaporan.namaKoordinator || '-'}</strong></span> | 
            <span> Gedung: <strong>{currentLaporan.asramaGedung || '-'}</strong></span>
          </div>
        </div>

        <form id="laporanForm" onSubmit={(e) => e.preventDefault()} className="space-y-5 bg-card p-4 sm:p-6 rounded-2xl shadow-sm border border-border">
          
          {/* Summary Statistics Card */}
          {currentLaporan.namaKoordinator && (
            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-500/10 dark:to-teal-500/10 rounded-xl p-4 border border-emerald-100 dark:border-emerald-500/20 no-print">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Ringkasan Laporan
                </h3>
                <span className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/15 px-2 py-1 rounded-full font-medium">
                  {currentLaporan.periode || 'Periode ini'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-card rounded-lg p-3 border border-emerald-100 dark:border-emerald-500/20">
                  <p className="text-[10px] text-muted-foreground mb-1">Total Santri</p>
                  <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{santriList.length}</p>
                </div>
                <div className="bg-card rounded-lg p-3 border border-emerald-100 dark:border-emerald-500/20">
                  <p className="text-[10px] text-muted-foreground mb-1">Pelanggaran</p>
                  <p className="text-xl font-bold text-rose-600 dark:text-rose-400">{currentLaporan.pelanggaranSantri?.length || 0}</p>
                </div>
                <div className="bg-card rounded-lg p-3 border border-emerald-100 dark:border-emerald-500/20">
                  <p className="text-[10px] text-muted-foreground mb-1">Musyrif Hadir</p>
                  <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                    {currentLaporan.kehadiranMusyrifDetail?.filter(m => m.status === 'Hadir').length || 0}
                  </p>
                </div>
                <div className="bg-card rounded-lg p-3 border border-emerald-100 dark:border-emerald-500/20">
                  <p className="text-[10px] text-muted-foreground mb-1">Perhatian Khusus</p>
                  <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
                    {hitungSantriPerhatianKhusus(currentLaporan.santriPerhatianKhususItems)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Periode & Musyrif Pelapor */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-x-4 gap-y-3 pb-2">

            {/* Periode */}
            <div className="sm:col-span-3">
              <label htmlFor="laporan-periode" className="flex items-center text-xs sm:text-sm font-semibold text-foreground mb-1">
                Periode Laporan
              </label>
              <input
                id="laporan-periode"
                type="text"
                value={currentLaporan.periode}
                onChange={(e) => setCurrentLaporan({ ...currentLaporan, periode: e.target.value })}
                placeholder="Pekan Ke-3 Sep 2026"
                className="w-full h-11 px-3 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              />
              <p className="no-print mt-1.5 text-[11px] leading-snug text-muted-foreground">
                Judul arsip laporan
              </p>
            </div>

            {/* Musyrif / Koordinator Pelapor (Daftar Staf Bebas Duplikat) */}
            <div className="sm:col-span-5">
              <label htmlFor="laporan-musyrif" className="flex items-center justify-between gap-2 mb-1 text-xs sm:text-sm font-semibold text-foreground">
                <span>Musyrif / Koordinator</span>
                <span className="no-print shrink-0 text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded font-medium">
                  {staffList.length} Staf
                </span>
              </label>
              <select
                id="laporan-musyrif"
                value={currentLaporan.namaKoordinator}
                onChange={(e) => {
                  const selName = e.target.value;
                  const matchedStaff = staffList.find(s => s.nama === selName);
                  let targetAsrama = currentLaporan.asramaGedung;
                  if (matchedStaff?.asramaBinaan) {
                    targetAsrama = matchedStaff.asramaBinaan;
                  }
                  setCurrentLaporan({
                    ...currentLaporan,
                    namaKoordinator: selName,
                    koordinatorId: matchedStaff ? matchedStaff.id : '',
                    asramaGedung: targetAsrama
                  });
                }}
                className="w-full h-11 px-3 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              >
                <option value="">-- Pilih Nama Musyrif / Koordinator --</option>
                {staffList.map((st) => (
                  <option key={st.id || st.nama} value={st.nama}>
                    {st.nama}
                  </option>
                ))}
              </select>
              <p className="no-print mt-1.5 text-[11px] leading-snug text-muted-foreground">
                {pelaporTerpilih
                  ? `${pelaporTerpilih.peran}${pelaporTerpilih.asramaBinaan ? ` • ${pelaporTerpilih.asramaBinaan}` : ''}`
                  : 'Pilih nama penanggung jawab laporan'}
              </p>
            </div>

            {/* Asrama / Gedung Binaan */}
            <div className="sm:col-span-4">
              <label htmlFor="laporan-asrama" className="flex items-center gap-1.5 mb-1 text-xs sm:text-sm font-semibold text-foreground">
                <Building className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                <span>Asrama</span>
              </label>
              <select
                id="laporan-asrama"
                value={currentLaporan.asramaGedung}
                onChange={(e) => setCurrentLaporan({ ...currentLaporan, asramaGedung: e.target.value })}
                className="w-full h-11 px-3 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              >
                {pelaporTerpilih?.asramaBinaan ? (
                  <>
                    <option value={pelaporTerpilih.asramaBinaan}>{pelaporTerpilih.asramaBinaan}</option>
                    <option value="Semua Asrama / Gabungan">Semua Asrama / Gabungan</option>
                  </>
                ) : (
                  daftarAsramaLive.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))
                )}
              </select>
              <p className="no-print mt-1.5 text-[11px] leading-snug flex items-start gap-1">
                {!pelaporTerpilih ? (
                  <span className="text-muted-foreground">Pilih musyrif untuk isi otomatis</span>
                ) : !pelaporTerpilih.asramaBinaan ? (
                  <span className="text-muted-foreground">Staf ini belum punya asrama binaan</span>
                ) : currentLaporan.asramaGedung === pelaporTerpilih.asramaBinaan ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Otomatis memilih {pelaporTerpilih.asramaBinaan}
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">
                    Dipilih manual — asrama binaan {pelaporTerpilih.asramaBinaan}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* 1. Kehadiran Musyrif */}
          <div className="border-t border-border pt-4">
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs sm:text-sm font-semibold text-foreground">
                1. Kehadiran Musyrif
              </label>
              <button 
                type="button" 
                onClick={() => setShowRosterModal(true)}
                className="no-print text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Roster Presensi</span>
              </button>
            </div>
            <textarea 
              rows={3} 
              value={currentLaporan.kehadiranMusyrifTeks}
              onChange={(e) => setCurrentLaporan({ ...currentLaporan, kehadiranMusyrifTeks: e.target.value })}
              className="w-full p-3 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition leading-relaxed" 
              placeholder="Contoh: Seluruh musyrif hadir lengkap piket shalat 5 waktu dan ronda malam..."
            />
          </div>

          {/* 2. Pelanggaran Santri */}
          <div className="border-t border-border pt-4">
            <div className="flex justify-between items-center mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <label className="block text-xs sm:text-sm font-semibold text-foreground">
                    2. Pelanggaran Santri
                  </label>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 rounded-md inline-flex items-center gap-1 font-bold">
                    <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Auto-Sync ke Poin Santri
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground hidden sm:inline">
                  Terhubung Master Santri ({santriList.length} Santri 7 Asrama) & Buku Pedoman (Bab V)
                </span>
              </div>
              <button 
                type="button" 
                id="addViolationBtn" 
                onClick={handleAddViolation}
                className="no-print text-xs bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 shadow-xs active:scale-95 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Pelanggaran
              </button>
            </div>
            
            {currentLaporan.pelanggaranSantri.length === 0 ? (
              <div className="p-4 bg-muted/50 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
                Belum ada catatan pelanggaran santri pekan ini. (Nihil)
              </div>
            ) : (
              <div id="violationContainer" className="space-y-3">
                {currentLaporan.pelanggaranSantri.map((item, index) => (
                  <div key={item.id || index} className="violation-item bg-muted/50 p-4 rounded-xl border border-border relative space-y-3">
                    
                    {/* Header item: Santri Index & Remove Button */}
                    <div className="flex items-center justify-between pb-1 border-b border-border">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                          Santri #{index + 1}
                        </span>
                        {item.syncedToPelanggaran ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Poin Tersinkron
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30" title="Akan otomatis disinkronkan ke poin santri saat klik Simpan Laporan">
                            <Sparkles className="w-3 h-3 text-amber-600" />
                            Auto-Sync saat Simpan
                          </span>
                        )}
                      </div>
                      <button 
                        type="button" 
                        onClick={() => handleRemoveViolation(index)}
                        className="no-print text-rose-600 hover:text-rose-700 text-xs font-bold flex items-center gap-1 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      
                      {/* Nama Santri Input with Search Autocomplete from 103 Boarding Santri */}
                      <div className="relative">
                        <label className="text-[11px] font-semibold text-muted-foreground mb-0.5 block">
                          Nama Santri (Database 7 Asrama):
                        </label>
                        <div className="relative">
                          <input 
                            type="text" 
                            value={item.namaSantri}
                            onChange={(e) => {
                              handleUpdateViolation(index, 'namaSantri', e.target.value);
                              setActiveSantriIndex(index);
                              setSantriSearchQuery(e.target.value);
                            }}
                            onFocus={() => {
                              setActiveSantriIndex(index);
                              setSantriSearchQuery(item.namaSantri || '');
                            }}
                            className="w-full p-2.5 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm font-medium" 
                            placeholder="Ketik nama santri..."
                          />
                          {item.asrama && (
                            <span className="absolute right-2.5 top-2.5 text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-500/30">
                              {item.asrama}
                            </span>
                          )}
                        </div>

                        {/* Autocomplete Dropdown */}
                        {activeSantriIndex === index && filteredSantri.length > 0 && (
                          <div className="absolute z-20 left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-xl max-h-48 overflow-y-auto divide-y divide-border no-print">
                            {filteredSantri.map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => handleSelectSantri(index, st)}
                                className="w-full p-2.5 text-left hover:bg-emerald-50 dark:hover:bg-emerald-500/10 flex items-center justify-between text-xs transition"
                              >
                                <div>
                                  <div className="font-bold text-foreground">{st.nama}</div>
                                  <div className="text-[10px] text-muted-foreground">{st.asrama} • {st.kelas}</div>
                                </div>
                                <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded">
                                  Pilih
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Kelas & Status Pelanggaran */}
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-semibold text-muted-foreground mb-0.5 block">Kelas</label>
                          <input 
                            type="text" 
                            value={item.kelas}
                            onChange={(e) => handleUpdateViolation(index, 'kelas', e.target.value)}
                            className="w-full p-2 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm" 
                            placeholder="Contoh: VII-A (MTs) / X-MTA"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-muted-foreground mb-0.5 block">Status</label>
                          <select 
                            value={item.status || 'Baru'}
                            onChange={(e) => handleUpdateViolation(index, 'status', e.target.value)}
                            className="w-full p-2 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                          >
                            <option value="Baru">Baru</option>
                            <option value="Dalam Pembinaan">Dalam Pembinaan</option>
                            <option value="Proses Takzir">Proses Takzir</option>
                            <option value="Menunggu Sidang">Menunggu Sidang</option>
                            <option value="Selesai">Selesai</option>
                          </select>
                        </div>
                      </div>

                      {/* Pelanggaran Input & Buku Pedoman Search Trigger */}
                      <div>
                        <div className="flex items-center justify-between mb-0.5">
                          <label className="text-[11px] font-semibold text-muted-foreground">
                            Bentuk Pelanggaran:
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveViolationIndex(index);
                              setViolationSearchQuery('');
                              setSelectedVioCategory('Semua');
                            }}
                            className="no-print text-[11px] text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1"
                          >
                            <Search className="w-3 h-3 text-emerald-600" />
                            <span>Pilih dari Buku Pedoman (Bab V)</span>
                          </button>
                        </div>
                        
                        <div className="relative">
                          <input 
                            type="text" 
                            value={item.pelanggaran}
                            onChange={(e) => handleUpdateViolation(index, 'pelanggaran', e.target.value)}
                            className="w-full p-2 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm" 
                            placeholder="Contoh: Terlambat shalat shubuh berjamaah di masjid"
                          />
                          {item.points && (
                            <span className="absolute right-2.5 top-2 text-[11px] font-bold bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-500/30">
                              +{item.points} Poin
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Tindakan / Takzir */}
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground mb-0.5 block">Tindakan / Pembinaan</label>
                        <input 
                          type="text" 
                          value={item.tindakan}
                          onChange={(e) => handleUpdateViolation(index, 'tindakan', e.target.value)}
                          className="w-full p-2 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm" 
                          placeholder="Contoh: Teguran lisan, dzikir pagi bersama musyrif, takzir pembersihan"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Santri Perlu Perhatian Khusus */}
          <div className="border-t border-border pt-4">
            <div className="flex justify-between items-center mb-3">
              <label className="block text-xs sm:text-sm font-semibold text-foreground">
                3. Santri yang Perlu Perhatian Khusus
              </label>
              <button
                type="button"
                onClick={handleAddPerhatian}
                className="no-print text-xs bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 shadow-xs active:scale-95 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Santri
              </button>
            </div>

            {(currentLaporan.santriPerhatianKhususTeks || '').trim() !== '' && (
              <div className="mb-3 p-3 bg-muted/50 border border-border rounded-xl text-xs text-muted-foreground">
                <div className="flex items-start justify-between gap-2">
                  <p className="whitespace-pre-wrap leading-relaxed">{currentLaporan.santriPerhatianKhususTeks}</p>
                  <button
                    type="button"
                    onClick={() => setCurrentLaporan({ ...currentLaporan, santriPerhatianKhususTeks: '' })}
                    className="no-print text-rose-600 hover:text-rose-700 shrink-0"
                    title="Hapus catatan"
                    aria-label="Hapus catatan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {perhatianItems.length === 0 ? (
              <div className="p-4 bg-muted/50 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
                Belum ada santri yang perlu perhatian khusus. (Nihil)
              </div>
            ) : (
              <div className="space-y-3">
                {perhatianItems.map((item, index) => (
                  <div key={item.id || index} className="perhatian-item bg-muted/50 p-4 rounded-xl border border-border space-y-3">
                    <div className="flex items-center justify-between pb-1 border-b border-border">
                      <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                        Santri #{index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePerhatian(index)}
                        className="no-print text-rose-600 hover:text-rose-700 text-xs font-bold flex items-center gap-1 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>

                    <div className="relative">
                      <label className="text-[11px] font-semibold text-muted-foreground mb-0.5 block">
                        Nama Santri (Database 7 Asrama):
                      </label>
                      <input
                        type="text"
                        value={item.namaSantri}
                        onChange={(e) => {
                          handleUpdatePerhatian(index, 'namaSantri', e.target.value);
                          setActivePerhatianIndex(index);
                          setPerhatianSearchQuery(e.target.value);
                        }}
                        onFocus={() => {
                          setActivePerhatianIndex(index);
                          setPerhatianSearchQuery(item.namaSantri || '');
                        }}
                        className="w-full p-2.5 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm font-medium"
                        placeholder="Ketik nama santri..."
                      />

                      {activePerhatianIndex === index && filteredSantriPerhatian.length > 0 && (
                        <div className="absolute z-20 left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-xl max-h-48 overflow-y-auto divide-y divide-border no-print">
                          {filteredSantriPerhatian.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => handleSelectSantriPerhatian(index, st)}
                              className="w-full p-2.5 text-left hover:bg-emerald-50 dark:hover:bg-emerald-500/10 flex items-center justify-between text-xs transition"
                            >
                              <div>
                                <div className="font-bold text-foreground">{st.nama}</div>
                                <div className="text-[10px] text-muted-foreground">{st.asrama} • {st.kelas}</div>
                              </div>
                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded">
                                Pilih
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground mb-0.5 block">Kelas</label>
                        <input
                          type="text"
                          value={item.kelas}
                          onChange={(e) => handleUpdatePerhatian(index, 'kelas', e.target.value)}
                          className="w-full p-2 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                          placeholder="Contoh: VII-B"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground mb-0.5 block">Tindak Lanjut</label>
                        <input
                          type="text"
                          value={item.tindakLanjut || ''}
                          onChange={(e) => handleUpdatePerhatian(index, 'tindakLanjut', e.target.value)}
                          className="w-full p-2 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                          placeholder="Contoh: Kontrol kesehatan oleh musyrif"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-muted-foreground mb-0.5 block">Alasan Perlu Perhatian</label>
                      <textarea
                        rows={2}
                        value={item.alasan}
                        onChange={(e) => handleUpdatePerhatian(index, 'alasan', e.target.value)}
                        className="w-full p-2 bg-background text-foreground border border-border rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-sm leading-relaxed"
                        placeholder="Contoh: Demam dan istirahat di UKS..."
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Masalah Asrama */}
          <div className="border-t border-border pt-4">
            <label className="block text-xs sm:text-sm font-semibold text-foreground mb-1">
              4. Masalah Asrama
            </label>
            <textarea 
              rows={3} 
              value={currentLaporan.masalahAsrama}
              onChange={(e) => setCurrentLaporan({ ...currentLaporan, masalahAsrama: e.target.value })}
              className="w-full p-3 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition leading-relaxed" 
              placeholder="Contoh: Kran air kamar mandi barat bocor, lampu selasar padam..."
            />
          </div>

          {/* 5. Evaluasi Musyrif */}
          <div className="border-t border-border pt-4">
            <label className="block text-xs sm:text-sm font-semibold text-foreground mb-1">
              5. Evaluasi Musyrif
            </label>
            <textarea 
              rows={3} 
              value={currentLaporan.evaluasiMusyrifTeks}
              onChange={(e) => setCurrentLaporan({ ...currentLaporan, evaluasiMusyrifTeks: e.target.value })}
              className="w-full p-3 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition leading-relaxed" 
              placeholder="Contoh: Musyrif kompak piket subuh tepat waktu, disarankan rolling ronda malam..."
            />
          </div>

          {/* 6. Rekomendasi */}
          <div className="border-t border-border pt-4">
            <label className="block text-xs sm:text-sm font-semibold text-foreground mb-1">
              6. Rekomendasi
            </label>
            <textarea 
              rows={3} 
              value={currentLaporan.rekomendasi}
              onChange={(e) => setCurrentLaporan({ ...currentLaporan, rekomendasi: e.target.value })}
              className="w-full p-3 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition leading-relaxed" 
              placeholder="Contoh: Mohon perbaikan instalasi pipa air oleh Sarpras sebelum waktu shubuh..."
            />
          </div>

        </form>

        {/* Bottom Action Bar */}
        <div className="mt-4 bg-card border border-border rounded-2xl p-3 sm:p-4 flex items-center justify-center gap-2 sm:gap-3 no-print shadow-sm">
          <div className="w-full flex items-center gap-2">
          
          {/* 1. Cetak / Simpan PDF */}
          <button 
            type="button" 
            onClick={handlePrint}
            className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 sm:py-3 px-3 rounded-xl font-bold text-xs sm:text-sm shadow-md active:scale-95 transition flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / PDF</span>
          </button>

          {/* 2. Salin WA */}
          <button 
            type="button" 
            onClick={handleCopyWhatsApp}
            className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground py-2.5 sm:py-3 px-3 rounded-xl font-bold text-xs sm:text-sm shadow-md active:scale-95 transition flex items-center justify-center gap-1.5"
          >
            {copiedWA ? <Check className="w-4 h-4 text-primary-foreground" /> : <Copy className="w-4 h-4" />}
            <span>{copiedWA ? 'Tersalin!' : 'Salin WA'}</span>
          </button>

          {/* 3. Kirim WA */}
          <button 
            type="button" 
            onClick={handleShareWhatsApp}
            className="p-2.5 sm:p-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold shadow-md active:scale-95 transition flex items-center justify-center shrink-0"
            title="Kirim ke WhatsApp Langsung"
          >
            <Share2 className="w-4 h-4" />
          </button>

          {/* 4. Simpan Laporan */}
          <button 
            type="button" 
            disabled={isSaving}
            onClick={handleSaveLaporan}
            className="flex-1 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white py-2.5 sm:py-3 px-3 rounded-xl font-bold text-xs sm:text-sm shadow-md active:scale-95 transition flex items-center justify-center gap-1.5"
            title={isSaving ? "Menyinkronkan pelanggaran & menyimpan..." : "Simpan Laporan & Auto-Sync Poin Santri"}
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Menyimpan...' : 'Simpan'}</span>
          </button>

          {/* 5. Reset Form */}
          <button 
            type="button" 
            onClick={async () => {
              const okKosong = await confirm({
                title: 'Kosongkan form?',
                description: 'Data yang belum disimpan akan hilang.',
                confirmLabel: 'Kosongkan',
                tone: 'danger',
              });
              if (okKosong) {
                setCurrentLaporan({
                  ...currentLaporan,
                  pelanggaranSantri: [],
                  santriPerhatianKhususTeks: '',
                  santriPerhatianKhususItems: [],
                  masalahAsrama: '',
                  evaluasiMusyrifTeks: '',
                  evaluasiMusyrifItems: [],
                  rekomendasi: ''
                });
                showToast('Form telah dikosongkan');
              }
            }}
            className="p-2.5 sm:p-3 bg-muted hover:bg-muted/80 text-foreground rounded-xl font-bold shadow-md active:scale-95 transition flex items-center justify-center shrink-0"
            title="Kosongkan Form"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          </div>
        </div>
      </main>

      {/* ── Modal: Buku Pedoman Santri (Bab V) Violation Picker ── */}
      {activeViolationIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-gray-950/70 backdrop-blur-xs no-print animate-in fade-in">
          <div className="w-full max-w-xl bg-card rounded-2xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[85vh]">
            
            {/* Modal Header */}
            <div className="p-4 bg-emerald-700 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base">Pilih Pelanggaran (Buku Pedoman Santri)</h3>
                <p className="text-[11px] text-emerald-100">Pasal & Poin Pelanggaran Bab V</p>
              </div>
              <button 
                type="button" 
                onClick={() => setActiveViolationIndex(null)}
                className="p-1 rounded-lg hover:bg-emerald-800 text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Category Filter & Search Bar */}
            <div className="p-3 bg-muted/50 border-b border-border space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                <input
                  type="text"
                  value={violationSearchQuery}
                  onChange={(e) => setViolationSearchQuery(e.target.value)}
                  placeholder="Cari pasal, kata kunci, shalat, hp, kabur..."
                  className="w-full pl-9 pr-3 py-2 bg-background text-foreground border border-border rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
                {['Semua', 'Ringan', 'Sedang', 'Berat'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedVioCategory(cat)}
                    className={`px-3 py-1 rounded-full font-bold transition shrink-0 ${
                      selectedVioCategory === cat 
                        ? 'bg-emerald-700 text-white shadow-xs' 
                        : 'bg-background text-muted-foreground border border-border hover:bg-muted'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* List of Violations */}
            <div className="p-3 overflow-y-auto divide-y divide-border flex-1">
              {filteredPedomanViolations.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">
                  Tidak ditemukan pasal pelanggaran yang cocok.
                </div>
              ) : (
                filteredPedomanViolations.map((vio) => (
                  <button
                    key={vio.id}
                    type="button"
                    onClick={() => handleSelectPedomanViolation(activeViolationIndex, vio)}
                    className="w-full p-3 text-left hover:bg-emerald-50/70 dark:hover:bg-emerald-500/10 flex items-start justify-between gap-2 transition group rounded-lg"
                  >
                    <div>
                      <div className="font-semibold text-foreground text-xs sm:text-sm group-hover:text-emerald-900 dark:group-hover:text-emerald-300">
                        {vio.name}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        Kategori: <span className="font-medium text-foreground">{vio.category}</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 shrink-0">
                      +{vio.points} Poin
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Presensi Staf / Musyrif Checklist ── */}
      {showRosterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-gray-950/70 backdrop-blur-xs no-print animate-in fade-in">
          <div className="w-full max-w-lg bg-card rounded-2xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-4 bg-emerald-700 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base">Checklist Presensi Musyrif</h3>
                <p className="text-[11px] text-emerald-100">{staffList.length} Staf & Musyrif Terdaftar</p>
              </div>
              <button 
                type="button" 
                onClick={() => setShowRosterModal(false)}
                className="p-1 rounded-lg hover:bg-emerald-800 text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto divide-y divide-border flex-1">
              {(currentLaporan.kehadiranMusyrifDetail || []).map((st, idx) => (
                <div key={st.staffId || idx} className="py-2.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground">{st.nama}</span>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      {st.asrama || st.peran}
                      {!statusKehadiranTerisi(st.status) && (
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 px-1.5 py-0.5 rounded">
                          Belum diisi
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {STATUS_KEHADIRAN_TERISI.map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          const updated = [...(currentLaporan.kehadiranMusyrifDetail || [])];
                          updated[idx] = { ...updated[idx], status };
                          setCurrentLaporan({ ...currentLaporan, kehadiranMusyrifDetail: updated });
                        }}
                        className={`px-2 py-0.5 rounded text-[11px] font-bold transition ${
                          st.status === status
                            ? 'bg-emerald-700 text-white shadow-xs'
                            : 'bg-muted text-muted-foreground hover:bg-muted/80'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={st.keterangan || ''}
                    onChange={(e) => {
                      const updated = [...(currentLaporan.kehadiranMusyrifDetail || [])];
                      updated[idx] = { ...updated[idx], keterangan: e.target.value };
                      setCurrentLaporan({ ...currentLaporan, kehadiranMusyrifDetail: updated });
                    }}
                    placeholder="Keterangan piket / tugas luar / sakit..."
                    className="w-full p-1.5 bg-background text-foreground border border-border rounded text-[11px] outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="p-3 bg-muted/50 border-t border-border flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">
                {hitungBelumDiisi(currentLaporan.kehadiranMusyrifDetail) > 0
                  ? `${hitungBelumDiisi(currentLaporan.kehadiranMusyrifDetail)} musyrif belum diisi`
                  : 'Semua presensi sudah diisi'}
              </span>
              <button
                type="button"
                onClick={handleGeneratePresensiSummary}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Rangkum ke Kolom Kehadiran</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Riwayat / Arsip Laporan ── */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-gray-950/70 backdrop-blur-xs no-print animate-in fade-in">
          <div className="w-full max-w-lg bg-card rounded-2xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[80vh]">
            <div className="p-4 bg-muted text-foreground border-b border-border flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base">Arsip Laporan Musyrif</h3>
                <p className="text-[11px] text-muted-foreground">{savedLaporanList.length} Laporan Tersimpan</p>
              </div>
              <button 
                type="button" 
                onClick={() => setShowHistoryModal(false)}
                className="p-1 rounded-lg hover:bg-background text-foreground transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto divide-y divide-border flex-1">
              {savedLaporanList.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  Belum ada arsip laporan yang tersimpan.
                </div>
              ) : (
                savedLaporanList.map((lap) => (
                  <div key={lap.id} className="p-3 hover:bg-muted/50 flex items-center justify-between gap-2 text-xs rounded-lg">
                    <div>
                      <div className="font-bold text-foreground">{lap.periode || 'Tanpa Periode'}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {lap.namaKoordinator ? `Koordinator: ${lap.namaKoordinator}` : ''} • {new Date(lap.updatedAt || lap.createdAt).toLocaleDateString('id-ID')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentLaporan(lap);
                          setShowHistoryModal(false);
                          showToast(`Laporan periode ${lap.periode} dimuat`);
                        }}
                        className="px-2.5 py-1 bg-emerald-700 text-white rounded-lg font-bold text-xs"
                      >
                        Buka
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const barisTersinkron = (lap.pelanggaranSantri || []).filter(
                            (v) => v.syncedToPelanggaran && v.pelanggaranDocId
                          );
                          const okHapus = await confirm({
                            title: 'Hapus laporan?',
                            description: barisTersinkron.length > 0
                              ? `Laporan periode ${lap.periode || '-'} dan ${barisTersinkron.length} poin pelanggaran terkait akan dihapus permanen.`
                              : `Laporan periode ${lap.periode || '-'} akan dihapus permanen.`,
                            confirmLabel: 'Hapus',
                            tone: 'danger',
                          });
                          if (!okHapus) return;
                          try {
                            for (const v of barisTersinkron) {
                              await LaporanMusyrifService.removeViolationFromCentralDB(v.pelanggaranDocId as string);
                            }
                            await deleteLaporanMusyrif(lap.id);
                            setSavedLaporanList(prev => prev.filter(l => l.id !== lap.id));
                            showToast(barisTersinkron.length > 0
                              ? `Laporan dihapus & ${barisTersinkron.length} poin pelanggaran ditarik`
                              : 'Laporan dihapus');
                          } catch (err) {
                            console.error('Gagal menghapus laporan musyrif:', err);
                            showToast('Gagal menghapus laporan / menarik poin dari server. Coba lagi.');
                          }
                        }}
                        className="p-1 text-rose-500 hover:text-rose-700"
                        title="Hapus Laporan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 sm:bottom-24 right-4 z-50 bg-foreground text-background px-4 py-2.5 rounded-xl shadow-xl border border-border flex items-center gap-2 text-xs font-semibold no-print animate-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
