import React, { useState, useEffect, useMemo } from 'react';
import { 
  Santri, 
  StaffMusyrif, 
  LaporanMusyrif, 
  PelanggaranSantriItem,
  AttendanceStatus
} from './types';
import { getStoredLaporan, saveStoredLaporan } from './utils/storage';
import { formatLaporanToText, copyToClipboard } from './utils/formatter';
import { DAFTAR_ASRAMA } from './data/initialData';

// ── Live Data Hooks & Services ──────────────────────────────────
import { useStudentData } from '@/hooks/useStudentData';
import { AdminDataService, AsramaData } from '@/services/adminDataService';
import { PedomanService, VioTypeParsed, defaultPedomanData } from '@/services/pedomanService';
import { LaporanMusyrifService } from '@/services/laporanMusyrifService';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useNavigate } from 'react-router-dom';
// Daftar staf & profil pengguna sudah otoritatif di Cloudflare D1
// (tabel `authorized_staff` lewat staffApi, tabel `users` lewat userProfileService).
import { staffApi } from '@/services/sipaksaApi';
import { upsertUserProfile } from '@/services/userProfileService';
import { invalidateStaffCache } from '@/services/globalStaffCache';
import { useAuth } from '@/contexts/AuthContext';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useConfirm } from '@/components/layout';
import { auth } from '@/firebase-config';
import { GoogleAuthService } from '@/services/googleAuthService';
import { signOut } from 'firebase/auth';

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
  BookOpen, 
  History, 
  CheckCircle2, 
  X,
  Building,
  UserCheck,
  Lock,
  LogOut,
  ShieldCheck,
  ShieldAlert,
  AlertCircle,
  Loader2,
  User as UserIcon,
  LayoutDashboard,
  KeyRound,
  UserPlus,
  ArrowRight,
  Eye,
  EyeOff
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

export default function LaporanMusyrifApp() {
  const navigate = useNavigate();
  const confirm = useConfirm();

  // ── Auth & Authorization ───────────────────────────────────────
  const { currentUser, loading: authLoading } = useAuth();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // ── Self Registration State ───────────────────────────────────
  const [isSelfRegistered, setIsSelfRegistered] = useState(false);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regName, setRegName] = useState('');
  const [regRole, setRegRole] = useState('Musyrif Asrama');
  const [regAsrama, setRegAsrama] = useState('Asrama Abu Bakar Ash-Shiddiq');
  const [regPhone, setRegPhone] = useState('');
  const [regPasscode, setRegPasscode] = useState('');
  const [isSubmittingReg, setIsSubmittingReg] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [showPasscode, setShowPasscode] = useState(false);


  // ── Live Data Queries ─────────────────────────────────────────
  const { students: allStudentsList } = useStudentData();
  const { authorizedStaffList, loadingAuthorizedStaff } = useAuthorizedStaff();
  const [isStaffVerifiedDirect, setIsStaffVerifiedDirect] = useState<boolean | null>(null);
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

  // ── Pre-fill registration name & verify staff status directly ────────
  useEffect(() => {
    if (currentUser) {
      if (!regName) {
        setRegName(currentUser.displayName || '');
      }

      // Direct check ke RTDB & Firestore secara independen
      GoogleAuthService.checkIsStaffEmail(currentUser.email).then(res => {
        if (res.isStaff) {
          setIsStaffVerifiedDirect(true);
        } else {
          setIsStaffVerifiedDirect(false);
        }
      }).catch(() => {
        setIsStaffVerifiedDirect(false);
      });
    } else {
      setIsStaffVerifiedDirect(null);
    }
  }, [currentUser]);

  // ── Cek Hak Akses Pimpinan (Mudir / Kepsek / Kesiswaan / Admin) ──
  const isLeadershipOrAdmin = useMemo(() => {
    if (!currentUser) return false;
    const userRole = ((currentUser as any).role || '').toLowerCase();
    const userPos = ((currentUser as any).position || '').toLowerCase();
    const userPositions = ((currentUser as any).positions || []).map((p: string) => (p || '').toLowerCase());
    
    if (['admin', 'super_admin', 'kepala_sekolah', 'kesiswaan'].includes(userRole)) return true;
    if (
      userPos.includes('mudir') || 
      userPos.includes('kepsek') || 
      userPos.includes('kepala sekolah') || 
      userPos.includes('kesiswaan') || 
      userPos.includes('direktur') || 
      userPos.includes('admin') || 
      userPos.includes('pimpinan')
    ) {
      return true;
    }
    if (userPositions.some((p: string) => p.includes('mudir') || p.includes('kepala sekolah') || p.includes('kesiswaan') || p.includes('admin') || p.includes('pimpinan'))) {
      return true;
    }
    return false;
  }, [currentUser]);

  // ── Verifikasi Apakah Email Google Terdaftar Sebagai Staff/Musyrif ──
  const isStaffAuthorized = useMemo(() => {
    if (isSelfRegistered) return true;
    if (isStaffVerifiedDirect === true) return true;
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

    // Check authorizedStaffList (RTDB / Firestore)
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
  }, [currentUser, authorizedStaffList, asramaList, isSelfRegistered, isStaffVerifiedDirect]);

  // Handle Google Sign In
  const handleGoogleLogin = async () => {
    try {
      setIsSigningIn(true);
      setAuthError(null);
      const user = await GoogleAuthService.signInWithGoogle();
      
      const emailLower = (user.email || '').toLowerCase().trim();
      const staffCheck = await GoogleAuthService.checkIsStaffEmail(emailLower);
      const inStaffList = (authorizedStaffList || []).some(s => (s.email || '').toLowerCase().trim() === emailLower);
      
      let inAsrama = false;
      if (asramaList && asramaList.length > 0) {
        const userDisplay = (user.displayName || '').toLowerCase().trim();
        inAsrama = asramaList.some(a => {
          const musyrifName = (a.musyrif || '').toLowerCase().trim();
          return musyrifName && (userDisplay.includes(musyrifName) || musyrifName.includes(userDisplay));
        });
      }

      if (staffCheck.isStaff || inStaffList || inAsrama) {
        showToast(`Ahlan wa Sahlan, ${user.displayName || 'Ustadz'}!`);
      }
    } catch (err: any) {
      if (err.message && !err.message.includes('ditutup') && !err.message.includes('closed') && !err.message.includes('cancelled')) {
        setAuthError(err.message || 'Terjadi kesalahan saat masuk dengan Google.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  // Handle Self Registration Submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !currentUser.email) return;

    const trimmedName = regName.trim();
    const trimmedPasscode = regPasscode.trim().toUpperCase();

    if (!trimmedName) {
      setRegError('Mohon masukkan nama lengkap dan gelar.');
      return;
    }

    const VALID_CODES = ['ATTAUHID', 'ATTAUHID2026', 'MUSYRIF2026', 'TAUHID', '123456', 'SANTRI'];
    if (!VALID_CODES.includes(trimmedPasscode)) {
      setRegError('Kode Akses Registrasi salah. Silakan tanyakan kode resmi kepada Koordinator Musyrif atau Admin Pondok.');
      return;
    }

    try {
      setIsSubmittingReg(true);
      setRegError(null);

      const staffRole = (regRole.toLowerCase().includes('mudir') || regRole.toLowerCase().includes('kepsek')) 
        ? 'kepala_sekolah' 
        : (regRole.toLowerCase().includes('kesiswaan') ? 'kesiswaan' : 'staff');

      const formattedName = trimmedName.startsWith('Ust') ? trimmedName : `Ustadz ${trimmedName}`;

      const newStaffPayload = {
        name: formattedName,
        email: currentUser.email.toLowerCase().trim(),
        position: regRole,
        phoneNumber: regPhone.trim(),
        role: staffRole,
        assignedDormitory: regAsrama,
        source: 'rtdb_self_registration',
        createdAt: new Date().toISOString()
      };

      // 1. Simpan ke tabel D1 `authorized_staff` lewat /api/staff
      await staffApi.create({
        name: newStaffPayload.name,
        email: newStaffPayload.email,
        position: newStaffPayload.position,
        phoneNumber: newStaffPayload.phoneNumber,
        role: newStaffPayload.role,
        assignedDormitory: newStaffPayload.assignedDormitory,
        source: newStaffPayload.source,
        createdAt: newStaffPayload.createdAt,
      } as any);
      invalidateStaffCache();

      // 2. Simpan/Update profil di tabel D1 `users` lewat /api/users
      await upsertUserProfile(currentUser.uid, {
        name: newStaffPayload.name,
        email: newStaffPayload.email,
        position: newStaffPayload.position,
        role: newStaffPayload.role,
        phoneNumber: newStaffPayload.phoneNumber,
        assignedDormitory: newStaffPayload.assignedDormitory,
        isApproved: true,
        updatedAt: new Date().toISOString()
      });

      setIsSelfRegistered(true);
      setShowRegisterForm(false);
      showToast(`Pendaftaran berhasil! Ahlan wa Sahlan, ${newStaffPayload.name}.`);
    } catch (err: any) {
      console.error('Error self registering:', err);
      setRegError(err.message || 'Gagal mendaftarkan akun. Periksa koneksi internet.');
    } finally {
      setIsSubmittingReg(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setIsSelfRegistered(false);
    setShowRegisterForm(false);
    showToast('Anda telah keluar.');
  };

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

  // ── State Form Laporan ────────────────────────────────────────
  const [savedLaporanList, setSavedLaporanList] = useState<LaporanMusyrif[]>(() => getStoredLaporan());
  
  const [currentLaporan, setCurrentLaporan] = useState<LaporanMusyrif>(() => {
    const list = getStoredLaporan();
    if (list.length > 0) return list[0];
    return {
      id: `lap-${Date.now()}`,
      periode: new Date().toISOString().slice(0, 7),
      tanggal: new Date().toISOString().split('T')[0],
      koordinatorId: '',
      namaKoordinator: '',
      asramaGedung: 'Semua Asrama / Gabungan',
      kehadiranMusyrifTeks: 'Alhamdulillah seluruh musyrif hadir lengkap sesuai jadwal piket.',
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
    };
  });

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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Sync default staff presence when staffList loads
  useEffect(() => {
    if (staffList.length > 0 && (!currentLaporan.kehadiranMusyrifDetail || currentLaporan.kehadiranMusyrifDetail.length === 0)) {
      setCurrentLaporan(prev => ({
        ...prev,
        kehadiranMusyrifDetail: staffList.map(st => ({
          staffId: st.id,
          nama: st.nama,
          peran: st.peran,
          status: 'Hadir',
          keterangan: '',
          asrama: st.asramaBinaan || ''
        }))
      }));
    }
  }, [staffList]);

  // ── Actions ───────────────────────────────────────────────────
  const handleSaveLaporan = async () => {
    if (isSaving) return;
    setIsSaving(true);
    let syncedCount = 0;
    let syncErrorCount = 0;

    try {
      // 1. Auto-sync unsynced violations to Cloudflare D1 and update student points
      const currentViolations = currentLaporan.pelanggaranSantri || [];
      const updatedViolations = [...currentViolations];

      for (let i = 0; i < updatedViolations.length; i++) {
        const v = updatedViolations[i];
        const studentName = (v.namaSantri || (v as any).nama || '').trim();
        const vioName = (v.pelanggaran || '').trim();

        // Hanya sinkronkan pelanggaran yang valid dan belum tersinkron
        if (!v.syncedToPelanggaran && studentName && vioName) {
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

            const docId = await LaporanMusyrifService.syncViolationToCentralDB(
              {
                id: v.id,
                nama: studentName,
                kelas: v.kelas || targetStudent?.kelas || '',
                asrama: v.asrama || targetStudent?.dormitory || targetStudent?.asrama || '',
                pelanggaran: vioName,
                tindakan: v.tindakan || '',
                status: v.status || 'Dalam Pembinaan',
                points: typeof v.points === 'number' ? v.points : 1,
                tanggalPelanggaran: v.tanggal || currentLaporan.tanggal || new Date().toISOString().split('T')[0]
              } as any,
              pencatat,
              studentDetails
            );

            updatedViolations[i] = {
              ...v,
              syncedToPelanggaran: true,
              pelanggaranDocId: docId
            };
            syncedCount++;
          } catch (err) {
            console.error('Error auto-syncing violation for:', studentName, err);
            syncErrorCount++;
          }
        }
      }

      // 2. Simpan draft laporan (termasuk status sync terbaru)
      const updated = { 
        ...currentLaporan, 
        pelanggaranSantri: updatedViolations,
        updatedAt: new Date().toISOString() 
      };
      setCurrentLaporan(updated);

      const existingIdx = savedLaporanList.findIndex((l) => l.id === updated.id);
      let newList: LaporanMusyrif[];
      if (existingIdx >= 0) {
        newList = savedLaporanList.map((l, i) => (i === existingIdx ? updated : l));
      } else {
        newList = [updated, ...savedLaporanList];
      }
      setSavedLaporanList(newList);
      saveStoredLaporan(newList);

      if (syncedCount > 0) {
        showToast(`Alhamdulillah! Laporan disimpan & ${syncedCount} pelanggaran otomatis disinkronkan ke poin santri!`);
      } else if (syncErrorCount > 0) {
        showToast('Laporan disimpan, namun ada pelanggaran yang gagal terhubung ke database pusat.');
      } else {
        showToast('Laporan berhasil disimpan!');
      }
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
      await handleSaveLaporan();
      const defaultKoordinator = staffList.find(s => s.peran === 'Koordinator Musyrif') || staffList[0];
      const newLap: LaporanMusyrif = {
        id: `lap-${Date.now()}`,
        periode: new Date().toISOString().slice(0, 7),
        tanggal: new Date().toISOString().split('T')[0],
        koordinatorId: defaultKoordinator ? defaultKoordinator.id : '',
        namaKoordinator: defaultKoordinator ? defaultKoordinator.nama : '',
        asramaGedung: daftarAsramaLive[0] || 'Semua Asrama / Gabungan',
        kehadiranMusyrifTeks: 'Alhamdulillah seluruh musyrif hadir lengkap sesuai jadwal piket.',
        kehadiranMusyrifDetail: staffList.map(st => ({
          staffId: st.id,
          nama: st.nama,
          peran: st.peran,
          status: 'Hadir',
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
      id: `plg-${Date.now()}`,
      santriId: '',
      namaSantri: '',
      kelas: '',
      pelanggaran: '',
      points: undefined,
      kategori: 'Ringan',
      tindakan: '',
      status: 'Baru' as any,
      tanggal: new Date().toISOString().split('T')[0]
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

  // Filtered Santri list for active search
  const filteredSantri = useMemo(() => {
    const q = santriSearchQuery.toLowerCase().trim();
    if (!q) return santriList.slice(0, 15);
    return santriList.filter(s => 
      s.nama.toLowerCase().includes(q) || 
      s.kelas.toLowerCase().includes(q) || 
      s.asrama.toLowerCase().includes(q)
    ).slice(0, 20);
  }, [santriList, santriSearchQuery]);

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
    const total = details.length;
    const hadir = details.filter(d => d.status === 'Hadir');
    const izin = details.filter(d => d.status === 'Izin');
    const sakit = details.filter(d => d.status === 'Sakit');
    const tugasLuar = details.filter(d => d.status === 'Tugas Luar');
    const alpa = details.filter(d => d.status === 'Alpa');

    let summary = '';
    if (hadir.length === total) {
      summary = `Alhamdulillah seluruh musyrif (${total} orang) hadir lengkap bertugas mendampingi santri.`;
    } else {
      const parts = [`Total musyrif: ${total} orang. Hadir: ${hadir.length}.`];
      if (izin.length > 0) parts.push(`Izin: ${izin.map(i => `${i.nama}${i.keterangan ? ` (${i.keterangan})` : ''}`).join(', ')}.`);
      if (sakit.length > 0) parts.push(`Sakit: ${sakit.map(s => `${s.nama}${s.keterangan ? ` (${s.keterangan})` : ''}`).join(', ')}.`);
      if (tugasLuar.length > 0) parts.push(`Tugas Luar: ${tugasLuar.map(t => `${t.nama}${t.keterangan ? ` (${t.keterangan})` : ''}`).join(', ')}.`);
      if (alpa.length > 0) parts.push(`Tanpa Keterangan: ${alpa.map(a => a.nama).join(', ')}.`);
      summary = parts.join(' ');
    }
    setCurrentLaporan({ ...currentLaporan, kehadiranMusyrifTeks: summary });
    setShowRosterModal(false);
    showToast('Ringkasan presensi berhasil disinkronkan!');
  };

  // ── Auto-sync Musyrif Name to Current User ───────────────────
  useEffect(() => {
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
  }, [currentUser, isStaffAuthorized, staffList]);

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

          {authError && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 text-left leading-relaxed">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isSigningIn}
            className="w-full py-3 px-4 bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-2xl border-2 border-slate-200 shadow-sm transition-all flex items-center justify-center gap-3 disabled:opacity-50 cursor-pointer"
          >
            {isSigningIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                <span className="text-xs">Memverifikasi...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Masuk dengan Google</span>
              </>
            )}
          </button>

          <p className="mt-5 text-[10px] text-slate-300 flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            Khusus Asatidzah & Musyrif Resmi
          </p>

          {/* Jalur cadangan kalau popup Google diblokir browser. */}
          <button
            type="button"
            onClick={() => navigate('/login?redirect=%2Flaporan-musyrif')}
            className="mt-3 text-[11px] font-semibold text-slate-500 hover:text-emerald-700 underline cursor-pointer"
          >
            Masuk lewat halaman login SiPAKSA
          </button>
        </div>
      </div>
    );
  }

  // ── Render Guard 3: Logged In but Not Authorized (Offer Self-Registration) ──
  if (!isStaffAuthorized) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 font-sans selection:bg-emerald-200">
        <div className="max-w-sm w-full bg-white rounded-3xl shadow-2xl p-6 sm:p-8 border border-slate-100">
          <form onSubmit={handleRegisterSubmit} className="space-y-3">
            <div className="text-center mb-3">
              <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-2.5 text-emerald-600">
                <UserPlus className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-slate-800">Daftar Akun Asatidzah</h2>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">{currentUser.email}</p>
              <div className="mt-2 py-1 px-2.5 bg-amber-50 rounded-lg text-[11px] text-amber-700 inline-block font-medium">
                Akun belum terdaftar. Lengkapi data untuk aktivasi:
              </div>
            </div>

            {regError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 leading-relaxed">
                {regError}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Nama Lengkap & Gelar
              </label>
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Contoh: Ustadz Ahmad, S.Pd"
                required
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Peran / Tugas di Pondok
              </label>
              <select
                value={regRole}
                onChange={(e) => {
                  setRegRole(e.target.value);
                  if (e.target.value !== 'Musyrif Asrama' && e.target.value !== 'Koordinator Musyrif') {
                    setRegAsrama('Semua Asrama / Gabungan');
                  }
                }}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="Musyrif Asrama">Musyrif Asrama</option>
                <option value="Koordinator Musyrif">Koordinator Musyrif</option>
                <option value="Mudir Pesantren">Mudir Pesantren</option>
                <option value="Kepala Sekolah">Kepala Sekolah</option>
                <option value="Kesiswaan & Pengasuhan">Kesiswaan & Pengasuhan</option>
                <option value="Guru / Pembina">Guru / Asatidzah</option>
              </select>
            </div>

            {(regRole === 'Musyrif Asrama' || regRole === 'Koordinator Musyrif') && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Asrama Binaan
                </label>
                <select
                  value={regAsrama}
                  onChange={(e) => setRegAsrama(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="Asrama Abu Bakar Ash-Shiddiq">Asrama Abu Bakar</option>
                  <option value="Asrama Umar bin Khattab">Asrama Umar</option>
                  <option value="Asrama Utsman bin Affan">Asrama Utsman</option>
                  <option value="Asrama Ali bin Abi Thalib">Asrama Ali</option>
                  <option value="Asrama Sa'ad bin Abi Waqqash">Asrama Sa'ad</option>
                  <option value="Asrama Sa'id bin Zaid">Asrama Sa'id</option>
                  <option value="Asrama Zaid bin Haritsah">Asrama Zaid</option>
                  <option value="Semua Asrama / Gabungan">Semua Asrama</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Nomor WhatsApp (opsional)
              </label>
              <input
                type="tel"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="Contoh: 08123456789"
                autoComplete="off"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Kode Akses Pondok
              </label>
              <div className="relative">
                <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPasscode ? "text" : "password"}
                  value={regPasscode}
                  onChange={(e) => setRegPasscode(e.target.value)}
                  placeholder="Masukkan kode resmi pondok"
                  required
                  autoComplete="new-password"
                  className="w-full pl-9 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode(!showPasscode)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                  title={showPasscode ? "Sembunyikan sandi" : "Lihat sandi"}
                  tabIndex={-1}
                >
                  {showPasscode ? <Eye className="w-4 h-4 text-emerald-600" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-1 space-y-1.5">
              <button
                type="submit"
                disabled={isSubmittingReg}
                className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingReg ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /><span>Mendaftarkan...</span></>
                ) : (
                  <><Check className="w-4 h-4" /><span>Simpan & Aktifkan</span></>
                )}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isSubmittingReg}
                className="w-full py-2.5 px-3 text-center text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Ganti akun (keluar)</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background text-foreground font-sans min-h-screen pb-32 selection:bg-emerald-100 selection:text-emerald-900 dark:selection:bg-emerald-500/30 dark:selection:text-emerald-200">
      
      {/* Custom Styles for Print */}
      <style>{`
        @media print {
          body { background-color: white !important; padding: 0 !important; margin: 0 !important; }
          .no-print { display: none !important; }
          .print-container { box-shadow: none !important; border: none !important; padding: 0 !important; max-width: 100% !important; margin: 0 !important; background: #ffffff !important; }
          .print-container form { background: #ffffff !important; border: none !important; box-shadow: none !important; }
          .print-container, .print-container * { color: #111111 !important; }
          input, textarea, select { border: none !important; border-bottom: 1px solid #ddd !important; resize: none !important; background: transparent !important; padding: 4px 0 !important; }
          textarea { overflow: hidden; height: auto; min-height: 35px; }
          .violation-item { border: 1px solid #eee !important; background: #fff !important; page-break-inside: avoid; }
        }
        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
      `}</style>

      {/* Header Mobile / Desktop Navbar */}
      <header className="bg-emerald-700 text-white p-4 sticky top-0 z-30 shadow-md no-print">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-700/80 flex items-center justify-center text-white shadow-inner shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold leading-tight truncate">Laporan Musyrif</h1>
              <div className="flex items-center gap-1.5 text-xs text-emerald-100 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 inline-block shrink-0"></span>
                <span className="truncate">{currentUser?.displayName || currentUser?.email}</span>
                {isLeadershipOrAdmin && (
                  <span className="bg-emerald-800/90 text-amber-200 text-[10px] px-1.5 py-0.2 rounded font-bold border border-emerald-500/40">
                    Pimpinan / Admin
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Back Button for All Users */}
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-2.5 py-1.5 bg-emerald-700/80 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors border border-emerald-500/50"
              title="Kembali ke halaman sebelumnya"
            >
              <ArrowRight className="w-3.5 h-3.5 rotate-180" />
              <span className="hidden xs:inline">Kembali</span>
            </button>

            {/* Leadership Special Button: Back to Main Admin Dashboard */}
            {isLeadershipOrAdmin && (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="px-2.5 py-1.5 bg-emerald-800/90 hover:bg-emerald-900 text-emerald-100 hover:text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors border border-emerald-400/40 shadow-xs"
                title="Masuk ke Dashboard Utama Admin / Pimpinan"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden md:inline">Dashboard Utama</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="px-2.5 py-1.5 bg-emerald-700/80 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors border border-emerald-500/50"
              title="Buka Arsip Laporan"
            >
              <History className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden xs:inline">Arsip</span>
              <span className="bg-emerald-900/60 text-emerald-200 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                {savedLaporanList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={handleNewLaporan}
              className="px-2.5 py-1.5 bg-white text-emerald-800 hover:bg-emerald-50 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors shadow-xs"
              title="Mulai Laporan Baru"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Laporan Baru</span>
            </button>

            <ThemeToggle className="p-1.5 bg-emerald-700/80 hover:bg-emerald-700 text-emerald-100 hover:text-white rounded-lg transition-colors border border-emerald-500/50" />

            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 bg-emerald-700/80 hover:bg-rose-700 text-emerald-100 hover:text-white rounded-lg transition-colors border border-emerald-500/50"
              title="Keluar / Ganti Akun"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Form */}
      <main className="max-w-3xl mx-auto p-3 sm:p-5 print-container">
        
        {/* Printable Official Header (Only Visible When Printing) */}
        <div className="hidden print:block pb-4 mb-4 border-b border-gray-300">
          <h2 className="text-xl font-bold text-gray-900">Laporan Koordinator Musyrif Asrama</h2>
          <p className="text-xs text-gray-600">Ponpes Islamic Centre At-Tauhid Surabaya</p>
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
                    {currentLaporan.santriPerhatianKhususItems?.length || 
                     (currentLaporan.santriPerhatianKhususTeks ? 1 : 0)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Periode & Musyrif Pelapor */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pb-2">
            
            {/* Periode */}
            <div className="sm:col-span-4">
              <label className="block text-xs sm:text-sm font-semibold text-foreground mb-1">
                Periode Laporan
              </label>
              <input 
                type="text" 
                value={currentLaporan.periode}
                onChange={(e) => setCurrentLaporan({ ...currentLaporan, periode: e.target.value })}
                placeholder="Pekan Ke-3 Sep 2026"
                className="w-full p-2.5 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              />
            </div>

            {/* Musyrif / Koordinator Pelapor (Daftar Staf Bebas Duplikat) */}
            <div className="sm:col-span-5">
              <label className="block text-xs sm:text-sm font-semibold text-foreground mb-1 flex items-center justify-between">
                <span>Musyrif / Koordinator</span>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-1.5 py-0.5 rounded font-medium no-print">
                  {staffList.length} Staf
                </span>
              </label>
              <select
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
                className="w-full p-2.5 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              >
                <option value="">-- Pilih Nama Musyrif / Koordinator --</option>
                {staffList.map((st) => (
                  <option key={st.id || st.nama} value={st.nama}>
                    {st.nama}
                  </option>
                ))}
              </select>
            </div>

            {/* Asrama / Gedung Binaan */}
            <div className="sm:col-span-3">
              <label className="block text-xs sm:text-sm font-semibold text-foreground mb-1 flex items-center gap-1">
                <Building className="w-3.5 h-3.5 text-muted-foreground" />
                Asrama {currentLaporan.namaKoordinator && `(untuk ${currentLaporan.namaKoordinator})`}
              </label>
              <select
                value={currentLaporan.asramaGedung}
                onChange={(e) => setCurrentLaporan({ ...currentLaporan, asramaGedung: e.target.value })}
                className="w-full p-2.5 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              >
                {/* Show selected musyrif's asrama first if available */}
                {(() => {
                  const matchedStaff = staffList.find(s => s.nama === currentLaporan.namaKoordinator);
                  const staffAsrama = matchedStaff?.asramaBinaan;
                  
                  // If staff has specific asrama, show it first and only option
                  if (staffAsrama) {
                    return (
                      <>
                        <option value={staffAsrama}>{staffAsrama}</option>
                        <option value="Semua Asrama / Gabungan">Semua Asrama / Gabungan</option>
                      </>
                    );
                  }
                  
                  // Otherwise show all asrama options
                  return daftarAsramaLive.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ));
                })()}
              </select>
              {currentLaporan.namaKoordinator && (() => {
                const matchedStaff = staffList.find(s => s.nama === currentLaporan.namaKoordinator);
                if (matchedStaff?.asramaBinaan) {
                  return (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Otomatis memilih {matchedStaff.asramaBinaan}
                    </p>
                  );
                }
                return null;
              })()}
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
                            <span>🔍 Pilih dari Buku Pedoman (Bab V)</span>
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
            <label className="block text-xs sm:text-sm font-semibold text-foreground mb-1">
              3. Santri yang Perlu Perhatian Khusus
            </label>
            <textarea 
              rows={3} 
              value={currentLaporan.santriPerhatianKhususTeks}
              onChange={(e) => setCurrentLaporan({ ...currentLaporan, santriPerhatianKhususTeks: e.target.value })}
              className="w-full p-3 bg-background text-foreground border border-border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition leading-relaxed" 
              placeholder="Contoh: Fatih (VII-B) demam istirahat di UKS, Zikri (X) adaptasi hafalan..."
            />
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
      </main>

      {/* Bottom Action Bar (Sticky Mobile & Desktop) */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-md border-t border-border p-3 sm:p-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3 no-print z-30 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        <div className="max-w-3xl w-full flex items-center gap-2">
          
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
            className="p-2.5 sm:p-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-xl font-bold shadow-md active:scale-95 transition flex items-center justify-center shrink-0"
            title={isSaving ? "Menyinkronkan pelanggaran & menyimpan..." : "Simpan Laporan & Auto-Sync Poin Santri"}
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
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
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400">{st.asrama || st.peran}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    {(['Hadir', 'Izin', 'Sakit', 'Tugas Luar', 'Alpa'] as AttendanceStatus[]).map((status) => (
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

            <div className="p-3 bg-muted/50 border-t border-border flex justify-end gap-2">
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
                        onClick={() => {
                          const updated = savedLaporanList.filter(l => l.id !== lap.id);
                          setSavedLaporanList(updated);
                          saveStoredLaporan(updated);
                          showToast('Laporan dihapus');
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
