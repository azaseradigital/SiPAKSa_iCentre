import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useStudentData } from '@/hooks/useStudentData';
import { useNfcScanner } from '@/hooks/useNfcScanner';
import { normalizeUid, matchNfcUids } from '@/services/nfcService';
import { QrScannerCard } from '@/components/QrScannerCard';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
// Dompet santri (kas_santri/{stId}) dan mutasi (kas_transactions/{txId}) kini di Cloudflare D1.
import { ref, update, get, push } from '@/services/d1/rtdbShim';
import * as XLSX from 'xlsx';
import {
  Wallet, CreditCard, ArrowDownRight, ArrowUpRight, Nfc, Search, Filter, Plus,
  Sparkles, AlertCircle, CheckCircle2, Clock, Users, BookOpen, ShieldCheck,
  Building2, TrendingUp, Download, RefreshCw, DollarSign, Lock, Unlock, QrCode,
  Check, X, Eye, ChevronRight, UserCheck, Calendar, Shield, Settings, Sliders,
  Usb, Camera
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
// Tabs components replaced with plain conditional rendering
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog';

// ─── Interfaces ───────────────────────────────────────────────────────────────

export interface KasTransaction {
  id: string;
  studentId: string;
  namaSiswa: string;
  kelas: string;
  type: 'credit' | 'debit'; // credit = topup/setor, debit = belanja/tarik
  category: 'TopUp Uang Saku' | 'Belanja Canteen' | 'Tarik Tunai' | 'Tabungan Kelas' | 'Iuran Kas';
  amount: number;
  saldoBefore: number;
  saldoAfter: number;
  catatan?: string;
  operator: string;
  method: 'NFC' | 'Manual' | 'QR';
  timestamp: string;
  dateStr: string;
}

export interface StudentWallet {
  studentId: string;
  saldoUtama: number;
  limitHarian: number;
  terpakaiHariIni: number;
  tabunganBebas: number;
  tabunganTarget: number;
  lastUpdated: string;
}

// ─── Tab Configuration (Moved outside component for performance) ─────────────

const TAB_CONFIG = [
  {
    id: 'wallet' as const,
    label: 'Dompet Santri',
    sublabel: 'Saldo & Limit Harian',
    activeClass: 'bg-emerald-600 text-white',
    iconBg: 'bg-emerald-100 text-emerald-700',
    iconBgActive: 'bg-white/20 text-white',
    borderTop: 'border-t-[3px] border-t-emerald-600',
    dotColor: 'bg-emerald-400',
  },
  {
    id: 'pos' as const,
    label: 'POS Kantin',
    sublabel: 'Kantin / Kasir',
    activeClass: 'bg-teal-600 text-white',
    iconBg: 'bg-teal-100 text-teal-700',
    iconBgActive: 'bg-white/20 text-white',
    borderTop: 'border-t-[3px] border-t-teal-600',
    dotColor: 'bg-teal-400',
  },
  {
    id: 'tabungan' as const,
    label: 'Tabungan Kelas',
    sublabel: 'Program Wali Kelas',
    activeClass: 'bg-purple-600 text-white',
    iconBg: 'bg-purple-100 text-purple-700',
    iconBgActive: 'bg-white/20 text-white',
    borderTop: 'border-t-[3px] border-t-purple-600',
    dotColor: 'bg-purple-400',
  },
  {
    id: 'mutasi' as const,
    label: 'Mutasi & Audit',
    sublabel: 'Riwayat Transaksi',
    activeClass: 'bg-blue-600 text-white',
    iconBg: 'bg-blue-100 text-blue-700',
    iconBgActive: 'bg-white/20 text-white',
    borderTop: 'border-t-[3px] border-t-blue-600',
    dotColor: 'bg-blue-400',
  },
] as const;

// ─── Memoized Tab Button Component ───────────────────────────────────────────

const TabButton = React.memo<{
  tab: typeof TAB_CONFIG[number];
  isActive: boolean;
  onClick: () => void;
}>(({ tab, isActive, onClick }) => {
  const getIcon = (id: string) => {
    switch (id) {
      case 'wallet': return <Wallet size={20} />;
      case 'pos': return <Nfc size={20} />;
      case 'tabungan': return <BookOpen size={20} />;
      case 'mutasi': return <TrendingUp size={20} />;
      default: return null;
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 min-w-[160px] flex items-center gap-3 px-5 py-4 transition-colors duration-75 relative cursor-pointer select-none touch-manipulation border-0 outline-none appearance-none ${isActive ? tab.activeClass + ' ' + tab.borderTop : 'bg-white hover:bg-slate-50 border-t-[3px] border-t-transparent text-slate-600'}`}
    >
      {isActive && <span className="absolute left-0 top-1/4 bottom-1/4 w-[3px] rounded-r-full bg-white/40" />}
      <span className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center font-bold transition-colors duration-75 ${isActive ? tab.iconBgActive : tab.iconBg}`}>
        {getIcon(tab.id)}
      </span>
      <span className="text-left">
        <span className={`block font-extrabold text-sm leading-tight ${isActive ? 'text-white' : 'text-slate-800'}`}>{tab.label}</span>
        <span className={`block text-[11px] font-medium leading-tight mt-0.5 ${isActive ? 'text-white/75' : 'text-slate-400'}`}>{tab.sublabel}</span>
      </span>
      {isActive && <span className={`absolute top-3 right-3 w-2 h-2 rounded-full ${tab.dotColor} shadow-sm`} />}
    </button>
  );
});

export default function KasSantriPage() {
  const { toast } = useToast();
  const { currentUser: user, role, roles, positions, position, displayName, assignedClass } = useAuth();
  const { students, loading: loadingStudents, institutions, nfcUidMap } = useStudentData({ includeInactive: false });

  // ─── Role Detection ─────────────────────────────────────────────────────────

  const isAdminOrSuper = useMemo(() => {
    const allRoles = roles || [];
    const allPositions = positions || [];
    return (
      role === 'admin' || role === 'super_admin' ||
      allRoles.includes('admin') || allRoles.includes('super_admin') ||
      allPositions.some(p => p.toLowerCase().includes('admin') || p.toLowerCase().includes('kepala'))
    );
  }, [role, roles, positions]);

  const isWaliKelas = useMemo(() => {
    const allRoles = roles || [];
    const allPositions = positions || [];
    return (
      role === 'wali_kelas' ||
      position === 'Wali Kelas' ||
      allRoles.includes('wali_kelas') ||
      allPositions.includes('Wali Kelas')
    );
  }, [role, roles, position, positions]);

  // Kelas yang diampu Wali Kelas — cari dari assignedClass atau dari kelas santri yang guruHalaqah-nya = displayName
  const myKelas = useMemo(() => {
    if (!isWaliKelas && !assignedClass) return null;
    if (assignedClass) return assignedClass;
    // Fallback: cari dari student data
    if (displayName) {
      const found = students.find((s: any) => {
        const guru = String(s.guruHalaqah || s.waliKelas || '').toLowerCase();
        const myName = displayName.toLowerCase();
        return guru.includes(myName) || myName.includes(guru.split(' ')[0] || '');
      });
      return found?.kelas || null;
    }
    return null;
  }, [isWaliKelas, assignedClass, displayName, students]);

  // ─── State Management ───────────────────────────────────────────────────────

  const [activeTab, setActiveTab] = useState<'wallet' | 'pos' | 'tabungan' | 'mutasi'>('wallet');

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [tabunganSearchQuery, setTabunganSearchQuery] = useState('');
  const [selectedInst, setSelectedInst] = useState('all');
  const [selectedKelas, setSelectedKelas] = useState('all');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'all' | 'asrama' | 'non_asrama'>('all');
  const [tabunganKelasFilter, setTabunganKelasFilter] = useState('all');
  const [displayLimit, setDisplayLimit] = useState(20); // Reduced from 50 to 20 for faster initial render

  useEffect(() => {
    // Reset displayLimit dengan delay untuk mencegah re-render saat switching
    setDisplayLimit(20);
    
    // Gradually increase limit after tab switch
    const timeoutId = setTimeout(() => {
      setDisplayLimit(50);
    }, 300);
    
    return () => clearTimeout(timeoutId);
  }, [searchQuery, tabunganSearchQuery, selectedInst, selectedKelas, selectedTypeFilter, tabunganKelasFilter, activeTab]);

  // Wallets data cache from RTDB
  const [walletsMap, setWalletsMap] = useState<Map<string, StudentWallet>>(new Map());
  const [transactionsList, setTransactionsList] = useState<KasTransaction[]>([]);
  const [loadingWallets, setLoadingWallets] = useState(true);

  // Modal States
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [isTarikTunaiOpen, setIsTarikTunaiOpen] = useState(false);
  const [isSetorTabunganOpen, setIsSetorTabunganOpen] = useState(false);
  const [isTarikTabunganOpen, setIsTarikTabunganOpen] = useState(false);
  const [isSetLimitOpen, setIsSetLimitOpen] = useState(false);
  const [isWalletQuickActionOpen, setIsWalletQuickActionOpen] = useState(false);
  const [selectedStudentForAction, setSelectedStudentForAction] = useState<any | null>(null);
  const [txErrorModal, setTxErrorModal] = useState<{ open: boolean; title: string; message: string }>({
    open: false,
    title: '',
    message: '',
  });

  // Form Inputs
  const [inputAmount, setInputAmount] = useState<string>('50000');
  const [inputLimit, setInputLimit] = useState<string>('20000');
  const [inputCatatan, setInputCatatan] = useState<string>('');
  const [inputTabunganCategory, setInputTabunganCategory] = useState<'Bebas' | 'Target'>('Target');
  const [isProcessingTx, setIsProcessingTx] = useState(false);

  // POS NFC State
  const [isPosNfcActive, setIsPosNfcActive] = useState(false);
  const [posMode, setPosMode] = useState<'Canteen' | 'TarikTunai' | 'TabunganKelas'>('Canteen');
  const [posAmountInput, setPosAmountInput] = useState('10000');
  const [posCatatanInput, setPosCatatanInput] = useState('');
  const [showQrFallback, setShowQrFallback] = useState(false);
  const [activePosStudent, setActivePosStudent] = useState<any | null>(null);
  const [isPosConfirmOpen, setIsPosConfirmOpen] = useState(false);

  // ─── Fetch Kas Data From Realtime Database ──────────────────────────────────

  const fetchKasData = useCallback(async () => {
    setLoadingWallets(true);
    try {
      const snap = await get(ref(null, 'kas_santri'));
      if (snap.exists()) {
        const val = snap.val();
        const map = new Map<string, StudentWallet>();
        Object.keys(val).forEach(key => {
          map.set(key, val[key]);
        });
        setWalletsMap(map);
      }

      // Fetch Recent Transactions
      const txSnap = await get(ref(null, 'kas_transactions'));
      if (txSnap.exists()) {
        const txVal = txSnap.val();
        const txArr: KasTransaction[] = Object.values(txVal);
        txArr.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setTransactionsList(txArr);
      }
    } catch (err) {
      console.error("Fetch kas data error:", err);
    } finally {
      setLoadingWallets(false);
    }
  }, []);

  useEffect(() => {
    fetchKasData();
  }, [fetchKasData]);

  // ─── Audio Sound Feedback ──────────────────────────────────────────────────

  const playBipSound = (success = true) => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g);
      g.connect(ctx.destination);
      if (success) {
        osc.frequency.value = 1046.5; // C6 pitch
        g.gain.setValueAtTime(0.12, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else {
        osc.frequency.value = 280; // Low error pitch
        g.gain.setValueAtTime(0.18, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      }
    } catch {}
  };

  // Refs — stabilkan data dinamis agar handleNfcTap & useNfcScanner tidak restart berulang
  const activeTabRef = useRef(activeTab);
  const studentsRef = useRef(students);
  const nfcUidMapRef = useRef(nfcUidMap);
  const toastRef = useRef(toast);
  useEffect(() => { activeTabRef.current = activeTab; }, [activeTab]);
  useEffect(() => { studentsRef.current = students; }, [students]);
  useEffect(() => { nfcUidMapRef.current = nfcUidMap; }, [nfcUidMap]);
  useEffect(() => { toastRef.current = toast; }, [toast]);

  // Optimized Tab Switch Handler dengan instant visual update
  const handleTabSwitch = useCallback((tabId: 'wallet' | 'pos' | 'tabungan' | 'mutasi') => {
    // Langsung update activeTab tanpa transisi (untuk visual feedback instant)
    setActiveTab(tabId);
  }, []);

  // Stabilkan tab click handlers agar TabButton memo tidak invalid setiap render
  const handleWalletClick = useMemo(() => () => handleTabSwitch('wallet'), [handleTabSwitch]);
  const handlePosClick = useMemo(() => () => handleTabSwitch('pos'), [handleTabSwitch]);
  const handleTabunganClick = useMemo(() => () => handleTabSwitch('tabungan'), [handleTabSwitch]);
  const handleMutasiClick = useMemo(() => () => handleTabSwitch('mutasi'), [handleTabSwitch]);

  // ─── NFC Scanner Callback (Context-Aware Per Tab) ──────────────────────────

  // Stabilkan handleNfcTap: pakai ref untuk data yang sering berubah agar useNfcScanner tidak restart scanner berulang
  const handleNfcTap = useCallback((rawUid: string) => {
    const currentTab = activeTabRef.current;
    const currentStudents = studentsRef.current;
    const currentNfcUidMap = nfcUidMapRef.current;
    const currentToast = toastRef.current;

    const normUid = normalizeUid(rawUid);
    const cleanUid = rawUid.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    const bytes = cleanUid.match(/.{1,2}/g);
    const revClean = (bytes && (bytes.length === 4 || bytes.length === 7)) ? [...bytes].reverse().join('') : '';

    let student =
      currentNfcUidMap?.get(rawUid) ??
      currentNfcUidMap?.get(normUid) ??
      currentNfcUidMap?.get(cleanUid) ??
      (revClean ? currentNfcUidMap?.get(revClean) : undefined);

    if (!student) {
      student = currentStudents.find((s: any) => {
        const u = s.nfcUid || s.nfc_uid || s.cardUid || s.nfcID || s.nfc;
        if (!u) return false;
        return matchNfcUids(u, normUid) || matchNfcUids(u, rawUid);
      });
    }

    if (student) {
      playBipSound(true);

      if (currentTab === 'wallet') {
        setSelectedStudentForAction(student);
        setIsWalletQuickActionOpen(true);
        currentToast({
          title: "Kartu Terdeteksi! 🎯",
          description: `Dompet Santri: ${student.nama} (${student.kelas || 'Santri'})`,
        });
      } else if (currentTab === 'pos') {
        setActivePosStudent(student);
        setIsPosConfirmOpen(true);
        currentToast({
          title: "Kartu Terdeteksi! 🎯",
          description: `POS Kasir: ${student.nama} (${student.kelas || 'Santri'})`,
        });
      } else if (currentTab === 'tabungan') {
        setSelectedStudentForAction(student);
        setIsSetorTabunganOpen(true);
        currentToast({
          title: "Kartu Terdeteksi! 🎯",
          description: `Setor Tabungan: ${student.nama} (${student.kelas || 'Santri'})`,
        });
      } else if (currentTab === 'mutasi') {
        setSearchQuery(student.nama);
        currentToast({
          title: "Kartu Terdeteksi! 🎯",
          description: `Filter Mutasi: ${student.nama}`,
        });
      }
    } else {
      playBipSound(false);
      setTxErrorModal({
        open: true,
        title: "Kartu Belum Terdaftar ⚠️",
        message: `Kartu NFC (UID: ${normUid || rawUid}) belum terhubung ke data santri. Silakan daftarkan kartu melalui menu 'Registrasi Kartu'.`,
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const {
    isScanning: isNfcScanning,
    mode: nfcMode,
    error: nfcError,
    startScan: startNfcScan,
    stopScan: stopNfcScan,
    requestDevice: requestUsbDevice
  } = useNfcScanner(handleNfcTap);

  // Stabilkan scanner: restart hanya saat mode unsupported berubah atau unmount
  const isScannerSupported = nfcMode !== 'unsupported';
  const prevSupportedRef = useRef(isScannerSupported);
  const hasStartedRef = useRef(false);

  useEffect(() => {
    if (isScannerSupported && !hasStartedRef.current) {
      hasStartedRef.current = true;
      startNfcScan().catch(() => {});
      setIsPosNfcActive(true);
    }
    // Stop jika mode jadi unsupported
    if (!isScannerSupported && prevSupportedRef.current) {
      stopNfcScan();
      setIsPosNfcActive(false);
      hasStartedRef.current = false;
    }
    prevSupportedRef.current = isScannerSupported;
  }, [isScannerSupported]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Filtered Students List ────────────────────────────────────────────────

  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      // Search — pakai String() untuk handle jika nisn/nik bertipe number di database
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const nameMatch = String(s.nama || '').toLowerCase().includes(q);
        const nisnMatch = String(s.nisn || s.nik || '').toLowerCase().includes(q);
        const kelasMatch = String(s.kelas || '').toLowerCase().includes(q);
        if (!nameMatch && !nisnMatch && !kelasMatch) return false;
      }
      // Institution Filter
      if (selectedInst !== 'all' && s.institution !== selectedInst) return false;
      // Class Filter
      if (selectedKelas !== 'all' && s.kelas !== selectedKelas) return false;
      // Asrama vs Non-Asrama Filter
      const isAsrama = s.dormitory && s.dormitory !== '-' && s.dormitory !== 'Non Asrama';
      if (selectedTypeFilter === 'asrama' && !isAsrama) return false;
      if (selectedTypeFilter === 'non_asrama' && isAsrama) return false;

      return true;
    });
  }, [students, searchQuery, selectedInst, selectedKelas, selectedTypeFilter]);

  // Unique Classes
  const classOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => { if (s.kelas) set.add(s.kelas); });
    return Array.from(set).sort();
  }, [students]);

  // Santri untuk Tab Tabungan Kelas — difilter berdasarkan kelas Wali Kelas atau filter manual Admin & pencarian
  const tabunganStudents = useMemo(() => {
    return students.filter((s: any) => {
      // Filter Pencarian di Tab Tabungan
      if (tabunganSearchQuery) {
        const q = tabunganSearchQuery.toLowerCase();
        const nameMatch = String(s.nama || '').toLowerCase().includes(q);
        const nisnMatch = String(s.nisn || s.nik || '').toLowerCase().includes(q);
        const kelasMatch = String(s.kelas || '').toLowerCase().includes(q);
        if (!nameMatch && !nisnMatch && !kelasMatch) return false;
      }
      // Wali Kelas: hanya tampilkan santri kelasnya
      if (isWaliKelas && myKelas) {
        return String(s.kelas || '').trim() === String(myKelas).trim();
      }
      // Admin: gunakan filter kelas manual
      if (tabunganKelasFilter !== 'all') {
        return String(s.kelas || '').trim() === String(tabunganKelasFilter).trim();
      }
      return true;
    }).sort((a: any, b: any) => String(a.nama || '').localeCompare(String(b.nama || '')));
  }, [students, isWaliKelas, myKelas, tabunganKelasFilter, tabunganSearchQuery]);

  // Paginated slices for 0ms lag rendering
  const visibleFilteredStudents = useMemo(() => {
    return filteredStudents.slice(0, displayLimit);
  }, [filteredStudents, displayLimit]);

  const visibleTabunganStudents = useMemo(() => {
    return tabunganStudents.slice(0, displayLimit);
  }, [tabunganStudents, displayLimit]);

  // ─── Statistics Calculation ────────────────────────────────────────────────

  const stats = useMemo(() => {
    let totalSaldoUangSaku = 0;
    let totalTabunganKelas = 0;
    let totalTransaksiHariIni = 0;
    const todayStr = format(new Date(), 'yyyy-MM-dd');

    walletsMap.forEach(w => {
      totalSaldoUangSaku += w.saldoUtama || 0;
      totalTabunganKelas += (w.tabunganBebas || 0) + (w.tabunganTarget || 0);
    });

    transactionsList.forEach(t => {
      if (t.dateStr === todayStr) {
        totalTransaksiHariIni += t.amount || 0;
      }
    });

    const registeredNfcCount = students.filter(s => s.nfcUid).length;

    return {
      totalSaldoUangSaku,
      totalTabunganKelas,
      totalTransaksiHariIni,
      registeredNfcCount,
      totalSantri: students.length,
    };
  }, [walletsMap, transactionsList, students]);

  // ─── Action Handlers (TopUp / Tarik / Setor / POS) ──────────────────────────

  const executeWalletTransaction = async (
    targetStudent: any,
    type: 'credit' | 'debit',
    category: KasTransaction['category'],
    amount: number,
    catatan: string,
    isTabungan = false,
    tabunganSubCat: 'Bebas' | 'Target' = 'Bebas'
  ) => {
    if (!targetStudent || amount <= 0) return;
    setIsProcessingTx(true);
    const now = new Date();
    const dateStr = format(now, 'yyyy-MM-dd');
    const stId = targetStudent.id || targetStudent.nik || targetStudent.nisn;

    try {
      const currentWallet: StudentWallet = walletsMap.get(stId) || {
        studentId: stId,
        saldoUtama: 0,
        limitHarian: 20000,
        terpakaiHariIni: 0,
        tabunganBebas: 0,
        tabunganTarget: 0,
        lastUpdated: now.toISOString(),
      };

      let newSaldoUtama = currentWallet.saldoUtama;
      let newTabBebas = currentWallet.tabunganBebas;
      let newTabTarget = currentWallet.tabunganTarget;
      let newTerpakaiHariIni = currentWallet.terpakaiHariIni;

      // Cek debit limit & kecukupan saldo
      if (type === 'debit' && !isTabungan) {
        if (currentWallet.saldoUtama < amount) {
          throw new Error(`Saldo tidak mencukupi! Saldo saat ini: Rp ${currentWallet.saldoUtama.toLocaleString('id-ID')}`);
        }
        if (category === 'Belanja Canteen') {
          if (currentWallet.terpakaiHariIni + amount > currentWallet.limitHarian) {
            throw new Error(`Transaksi melebihi limit harian santri! (Limit: Rp ${currentWallet.limitHarian.toLocaleString('id-ID')}/hari)`);
          }
          newTerpakaiHariIni += amount;
        }
        newSaldoUtama -= amount;
      } else if (type === 'credit' && !isTabungan) {
        newSaldoUtama += amount;
      } else if (isTabungan) {
        if (type === 'credit') {
          if (tabunganSubCat === 'Bebas') newTabBebas += amount;
          else newTabTarget += amount;
        } else {
          if (tabunganSubCat === 'Bebas') {
            if (newTabBebas < amount) throw new Error("Saldo tabungan bebas tidak mencukupi!");
            newTabBebas -= amount;
          } else {
            if (newTabTarget < amount) throw new Error("Saldo tabungan target tidak mencukupi!");
            newTabTarget -= amount;
          }
        }
      }

      const updatedWallet: StudentWallet = {
        ...currentWallet,
        saldoUtama: newSaldoUtama,
        tabunganBebas: newTabBebas,
        tabunganTarget: newTabTarget,
        terpakaiHariIni: newTerpakaiHariIni,
        lastUpdated: now.toISOString(),
      };

      // 1. Update RTDB Wallet
      await update(ref(null, `kas_santri/${stId}`), updatedWallet as any);

      // 2. Push Transaction Record
      const txId = `TX_${Date.now()}`;
      const txData: KasTransaction = {
        id: txId,
        studentId: stId,
        namaSiswa: targetStudent.nama || 'Santri',
        kelas: targetStudent.kelas || '-',
        type,
        category,
        amount,
        saldoBefore: isTabungan ? (currentWallet.tabunganBebas + currentWallet.tabunganTarget) : currentWallet.saldoUtama,
        saldoAfter: isTabungan ? (newTabBebas + newTabTarget) : newSaldoUtama,
        catatan: catatan || `${category} (${type.toUpperCase()})`,
        operator: user?.displayName || user?.email || 'Admin Kasir',
        method: 'NFC',
        timestamp: now.toISOString(),
        dateStr,
      };

      await update(ref(null, `kas_transactions/${txId}`), txData as any);

      // Local State Update
      setWalletsMap(prev => new Map(prev).set(stId, updatedWallet));
      setTransactionsList(prev => [txData, ...prev]);

      toast({
        title: "Transaksi Berhasil! 🎉",
        description: `${targetStudent.nama} • ${category}: Rp ${amount.toLocaleString('id-ID')}`,
      });

      return true;
    } catch (err: any) {
      playBipSound(false);
      const errMsg = err?.message || "Terjadi kesalahan saat memproses transaksi.";
      setTxErrorModal({
        open: true,
        title: "Gagal Transaksi",
        message: errMsg,
      });
      return false;
    } finally {
      setIsProcessingTx(false);
    }
  };

  // Handler Submit TopUp Form
  const handleTopUpSubmit = async () => {
    const amt = parseInt(inputAmount, 10);
    if (!selectedStudentForAction || isNaN(amt) || amt <= 0) return;
    const ok = await executeWalletTransaction(
      selectedStudentForAction,
      'credit',
      'TopUp Uang Saku',
      amt,
      inputCatatan || 'Top-Up Saldo Uang Saku'
    );
    if (ok) {
      setIsTopUpOpen(false);
      setInputAmount('50000');
      setInputCatatan('');
    }
  };

  // Handler Submit Tarik Tunai Form
  const handleTarikTunaiSubmit = async () => {
    const amt = parseInt(inputAmount, 10);
    if (!selectedStudentForAction || isNaN(amt) || amt <= 0) return;
    const ok = await executeWalletTransaction(
      selectedStudentForAction,
      'debit',
      'Tarik Tunai',
      amt,
      inputCatatan || 'Tarik Tunai Uang Saku Mingguan'
    );
    if (ok) {
      setIsTarikTunaiOpen(false);
      setInputAmount('20000');
      setInputCatatan('');
    }
  };

  // Handler Submit Setor Tabungan Kelas
  const handleSetorTabunganSubmit = async () => {
    const amt = parseInt(inputAmount, 10);
    if (!selectedStudentForAction || isNaN(amt) || amt <= 0) return;
    const ok = await executeWalletTransaction(
      selectedStudentForAction,
      'credit',
      'Tabungan Kelas',
      amt,
      inputCatatan || `Setoran Tabungan Kelas (${inputTabunganCategory})`,
      true,
      inputTabunganCategory
    );
    if (ok) {
      setIsSetorTabunganOpen(false);
      setInputAmount('10000');
      setInputCatatan('');
    }
  };

  // Handler Submit Tarik Tabungan Kelas
  const handleTarikTabunganSubmit = async () => {
    const amt = parseInt(inputAmount, 10);
    if (!selectedStudentForAction || isNaN(amt) || amt <= 0) return;
    const ok = await executeWalletTransaction(
      selectedStudentForAction,
      'debit',
      'Tabungan Kelas',
      amt,
      inputCatatan || `Penarikan Tabungan Kelas (${inputTabunganCategory})`,
      true,
      inputTabunganCategory
    );
    if (ok) {
      setIsTarikTabunganOpen(false);
      setInputAmount('10000');
      setInputCatatan('');
    }
  };

  // Export Rekap Tabungan Kelas to Excel
  const handleExportTabunganExcel = () => {
    if (tabunganStudents.length === 0) {
      toast({ title: "Data Kosong", description: "Tidak ada santri untuk diexport.", variant: "destructive" });
      return;
    }
    const data = tabunganStudents.map((s: any, idx: number) => {
      const stId = s.id || s.nik || s.nisn;
      const wallet = walletsMap.get(stId);
      const tabBebas = wallet?.tabunganBebas || 0;
      const tabTarget = wallet?.tabunganTarget || 0;
      return {
        No: idx + 1,
        NISN: s.nisn || s.nik || '-',
        'Nama Santri': s.nama || '-',
        Kelas: s.kelas || '-',
        'Lembaga': s.institution || '-',
        'Tabungan Bebas (Rp)': tabBebas,
        'Tabungan Target (Rp)': tabTarget,
        'Total Tabungan (Rp)': tabBebas + tabTarget,
        'Guru Wali': s.guruHalaqah || s.waliKelas || '-',
      };
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap Tabungan');
    const labelKelas = isWaliKelas && myKelas ? myKelas : (tabunganKelasFilter !== 'all' ? tabunganKelasFilter : 'Semua_Kelas');
    XLSX.writeFile(wb, `Rekap_Tabungan_Santri_${labelKelas}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
    toast({ title: "Export Tabungan Berhasil 📊", description: "Laporan rekap tabungan berhasil diunduh." });
  };

  // Handler Set Limit Harian
  const handleSetLimitSubmit = async () => {
    const lim = parseInt(inputLimit, 10);
    if (!selectedStudentForAction || isNaN(lim) || lim < 0) return;
    const stId = selectedStudentForAction.id || selectedStudentForAction.nik || selectedStudentForAction.nisn;
    try {
      const current = walletsMap.get(stId) || {
        studentId: stId,
        saldoUtama: 0,
        limitHarian: 20000,
        terpakaiHariIni: 0,
        tabunganBebas: 0,
        tabunganTarget: 0,
        lastUpdated: new Date().toISOString(),
      };

      const updated = { ...current, limitHarian: lim };
      await update(ref(null, `kas_santri/${stId}`), updated);
      setWalletsMap(prev => new Map(prev).set(stId, updated));
      toast({
        title: "Limit Jajan Diperbarui 👍",
        description: `Limit harian ${selectedStudentForAction.nama} diubah menjadi Rp ${lim.toLocaleString('id-ID')}/hari`,
      });
      setIsSetLimitOpen(false);
    } catch (err: any) {
      toast({ title: "Gagal Update Limit", description: err.message, variant: "destructive" });
    }
  };

  // Export Mutasi to Excel
  const handleExportExcel = () => {
    const data = transactionsList.map((t, idx) => ({
      No: idx + 1,
      Tanggal: format(new Date(t.timestamp), 'dd/MM/yyyy HH:mm'),
      Nama: t.namaSiswa,
      Kelas: t.kelas,
      Kategori: t.category,
      Tipe: t.type === 'credit' ? 'Pemasukan (+)' : 'Pengeluaran (-)',
      Nominal: t.amount,
      'Saldo Sesudah': t.saldoAfter,
      Operator: t.operator,
      Catatan: t.catatan || '-',
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mutasi Kas Santri');
    XLSX.writeFile(wb, `Rekap_Mutasi_Kas_Santri_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
    toast({ title: "Export Sukses 📊", description: "Laporan rekap mutasi berhasil diunduh." });
  };

  return (
    <div className="flex flex-col">
      {/* ─── Header Banner ──────────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-700 to-cyan-800 text-white px-6 py-6 md:px-10 md:py-7 shadow-lg">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-md shrink-0">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-black tracking-tight">Kas & Uang Saku Santri</h1>
                <Badge className="bg-emerald-400 text-emerald-950 font-black text-[10px] uppercase tracking-wider">
                  System 360° Cashless
                </Badge>
              </div>
              <p className="text-emerald-100/90 font-medium text-xs mt-0.5">
                Pengelolaan saldo dompet digital, limit harian, POS tap NFC kantin, & tabungan kelas wali kelas.
              </p>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-start md:justify-end">
            <Button
              onClick={handleExportExcel}
              variant="outline"
              className="bg-white/10 hover:bg-white/20 text-white border-white/20 rounded-xl font-bold h-9 px-3.5 text-xs transition-all shadow-xs"
            >
              <Download className="w-4 h-4 mr-1.5" /> Export Excel
            </Button>
            <Button
              onClick={fetchKasData}
              variant="outline"
              className="bg-white/10 hover:bg-white/20 text-white border-white/20 rounded-xl font-bold h-9 px-3 text-xs transition-all shadow-xs"
            >
              <RefreshCw className="w-4 h-4 mr-1.5" /> Refresh Data
            </Button>
          </div>
        </div>

        {/* ─── Metric Cards Grid ────────────────────────────────────────────────── */}
        <div className="max-w-7xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mt-6">
          <div className="bg-white/10 backdrop-blur-md border border-white/20 p-3.5 rounded-2xl flex items-center justify-between">
            <div>
              <p className="text-emerald-200 text-[10px] font-black uppercase tracking-wider">Total Uang Saku</p>
              <h3 className="text-lg md:text-xl font-black text-white mt-0.5">
                Rp {stats.totalSaldoUangSaku.toLocaleString('id-ID')}
              </h3>
            </div>
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
              <Wallet size={18} />
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/20 p-3.5 rounded-2xl flex items-center justify-between">
            <div>
              <p className="text-emerald-200 text-[10px] font-black uppercase tracking-wider">Total Tabungan Kelas</p>
              <h3 className="text-lg md:text-xl font-black text-white mt-0.5">
                Rp {stats.totalTabunganKelas.toLocaleString('id-ID')}
              </h3>
            </div>
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
              <Building2 size={18} />
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/20 p-3.5 rounded-2xl flex items-center justify-between">
            <div>
              <p className="text-emerald-200 text-[10px] font-black uppercase tracking-wider">Transaksi Hari Ini</p>
              <h3 className="text-lg md:text-xl font-black text-white mt-0.5">
                Rp {stats.totalTransaksiHariIni.toLocaleString('id-ID')}
              </h3>
            </div>
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
              <TrendingUp size={18} />
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/20 p-3.5 rounded-2xl flex items-center justify-between">
            <div>
              <p className="text-emerald-200 text-[10px] font-black uppercase tracking-wider">Kartu NFC Terdaftar</p>
              <h3 className="text-lg md:text-xl font-black text-white mt-0.5">
                {stats.registeredNfcCount} <span className="text-xs text-emerald-200 font-medium">/ {stats.totalSantri} Santri</span>
              </h3>
            </div>
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
              <Nfc size={18} />
            </div>
          </div>
        </div>
      </div>

      {/* ─── Main Content ───────────────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-5">
        {/* ─── Custom Tab Navigation Bar ────────────────────────────────────────── */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <div className="flex divide-x divide-slate-200 min-w-max">
              <TabButton tab={TAB_CONFIG[0]} isActive={activeTab === 'wallet'} onClick={handleWalletClick} />
              <TabButton tab={TAB_CONFIG[1]} isActive={activeTab === 'pos'} onClick={handlePosClick} />
              <TabButton tab={TAB_CONFIG[2]} isActive={activeTab === 'tabungan'} onClick={handleTabunganClick} />
              <TabButton tab={TAB_CONFIG[3]} isActive={activeTab === 'mutasi'} onClick={handleMutasiClick} />
            </div>
          </div>
        </div>

        {/* ─── TAB CONTENT ─────────────────────────────────────────────────────── */}
        <div className="space-y-5">

        {/* ─── TAB 1: DOMPET & UANG SAKU ──────────────────────────────────────── */}
        {activeTab === 'wallet' && (
          <div className="space-y-4">
            <Card className="rounded-2xl border border-slate-200 shadow-sm bg-white dark:bg-slate-900">
              <div className="p-4 md:p-5 space-y-4">
                {/* Search & Filter Bar */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <Input
                      placeholder="Cari nama santri, NISN, atau kelas..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 h-9.5 bg-slate-50 border-slate-200 text-xs font-medium rounded-xl"
                    />
                  </div>

                  <Select value={selectedInst} onValueChange={setSelectedInst}>
                    <SelectTrigger className="h-9.5 w-[140px] bg-slate-50 border-slate-200 rounded-xl text-xs font-bold">
                      <SelectValue placeholder="Lembaga" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Lembaga</SelectItem>
                      {institutions.map(i => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <Select value={selectedKelas} onValueChange={setSelectedKelas}>
                    <SelectTrigger className="h-9.5 w-[130px] bg-slate-50 border-slate-200 rounded-xl text-xs font-bold">
                      <SelectValue placeholder="Kelas" />
                    </SelectTrigger>
                    <SelectContent className="max-h-48">
                      <SelectItem value="all">Semua Kelas</SelectItem>
                      {classOptions.map(c => <SelectItem key={c} value={c}>Kelas {c}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <Select value={selectedTypeFilter} onValueChange={(v: any) => setSelectedTypeFilter(v)}>
                    <SelectTrigger className="h-9.5 w-[145px] bg-slate-50 border-slate-200 rounded-xl text-xs font-bold">
                      <SelectValue placeholder="Tipe Santri" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Santri</SelectItem>
                      <SelectItem value="asrama">Santri Asrama</SelectItem>
                      <SelectItem value="non_asrama">Santri Non-Asrama</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Table List Dompet Santri */}
                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                  <div className="grid grid-cols-[3rem_1fr_6rem_8rem_8rem_9rem] bg-slate-50 px-4 py-3 border-b border-slate-200 text-[10px] font-black text-slate-500 uppercase tracking-wider items-center">
                    <span>#</span>
                    <span>NAMA SANTRI</span>
                    <span>KELAS</span>
                    <span>SALDO UTAMA</span>
                    <span>LIMIT HARIAN</span>
                    <span className="text-right">AKSI KAS</span>
                  </div>

                  <ScrollArea className="max-h-[550px]">
                    {visibleFilteredStudents.length === 0 ? (
                      <div className="p-8 text-center text-slate-400 font-medium text-xs">
                        Tidak ada data santri yang cocok dengan filter pencarian.
                      </div>
                    ) : (
                      <>
                        {visibleFilteredStudents.map((s: any, idx: number) => {
                          const stId = s.id || s.nik || s.nisn;
                          const wallet = walletsMap.get(stId) || {
                            studentId: stId,
                            saldoUtama: 0,
                            limitHarian: 20000,
                            terpakaiHariIni: 0,
                            tabunganBebas: 0,
                            tabunganTarget: 0,
                            lastUpdated: '-',
                          };
                          const isAsrama = s.dormitory && s.dormitory !== '-' && s.dormitory !== 'Non Asrama';

                          // Stabilkan key agar React tidak remount saat data berubah
                          return (
                            <div
                              key={`${stId}-${wallet.saldoUtama}`}
                              className="grid grid-cols-[3rem_1fr_6rem_8rem_8rem_9rem] px-4 py-3 border-b border-slate-100 hover:bg-slate-50/80 transition-colors items-center text-xs"
                            >
                              <span className="font-bold text-slate-400">{idx + 1}</span>

                              {/* Nama Santri Info */}
                              <div className="flex flex-col min-w-0 pr-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{s.nama}</span>
                                  {s.nfcUid ? (
                                    <Badge className="bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase border-none px-1.5 py-0.2 shrink-0">
                                      NFC Active
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-slate-100 text-slate-400 text-[9px] font-bold uppercase border-none px-1.5 py-0.2 shrink-0">
                                      No NFC
                                    </Badge>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] text-slate-400 font-medium">{s.institution || '-'}</span>
                                  <span className="text-[10px] text-slate-300">•</span>
                                  <span className={`text-[10px] font-bold ${isAsrama ? 'text-blue-600' : 'text-amber-600'}`}>
                                    {isAsrama ? `Asrama: ${s.dormitory}` : 'Santri Non-Asrama'}
                                  </span>
                                </div>
                              </div>

                              {/* Kelas */}
                              <div>
                                <span className="bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded text-[11px]">
                                  {s.kelas || '-'}
                                </span>
                              </div>

                              {/* Saldo Utama */}
                              <div>
                                <span className={`font-black text-sm ${wallet.saldoUtama < 20000 ? 'text-rose-600' : 'text-emerald-700'}`}>
                                  Rp {wallet.saldoUtama.toLocaleString('id-ID')}
                                </span>
                              </div>

                              {/* Limit Harian */}
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-700">
                                  Rp {wallet.limitHarian.toLocaleString('id-ID')} <span className="text-[10px] text-slate-400 font-normal">/hari</span>
                                </span>
                                <span className="text-[9px] text-slate-400 font-medium">
                                  Terpakai: Rp {wallet.terpakaiHariIni.toLocaleString('id-ID')}
                                </span>
                              </div>

                              {/* Action Buttons */}
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  onClick={() => {
                                    setSelectedStudentForAction(s);
                                    setIsTopUpOpen(true);
                                  }}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] h-7 px-2 rounded-lg shadow-xs"
                                >
                                  <ArrowDownRight size={12} className="mr-0.5" /> TopUp
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedStudentForAction(s);
                                    setIsTarikTunaiOpen(true);
                                  }}
                                  className="border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-[10px] h-7 px-2 rounded-lg"
                                >
                                  <ArrowUpRight size={12} className="mr-0.5" /> Tarik
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  title="Set Limit Jajan Harian"
                                  onClick={() => {
                                    setSelectedStudentForAction(s);
                                    setInputLimit(String(wallet.limitHarian || 20000));
                                    setIsSetLimitOpen(true);
                                  }}
                                  className="h-7 w-7 p-0 text-slate-500 hover:text-slate-800"
                                >
                                  <Sliders size={13} />
                                </Button>
                              </div>
                            </div>
                          );
                        })}

                        {filteredStudents.length > visibleFilteredStudents.length && (
                          <div className="p-3 text-center border-t border-slate-100 bg-slate-50/50">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setDisplayLimit(prev => prev + 50)}
                              className="text-xs font-bold text-slate-700 h-8 px-4 rounded-xl border-slate-300 hover:bg-slate-100"
                            >
                              Tampilkan 50 Santri Lagi ({filteredStudents.length - visibleFilteredStudents.length} santri tersisa)...
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </ScrollArea>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* ─── TAB 2: POS CANTEEN & TAP NFC ──────────────────────────────────── */}
        {activeTab === 'pos' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: POS Scanner Control */}
              <Card className="lg:col-span-7 rounded-2xl border border-slate-200 shadow-sm bg-white dark:bg-slate-900 p-5 space-y-5">

                {/* POS Mode Selection */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black uppercase tracking-wider text-slate-600">Pilih Mode Operasional</label>
                    <Button
                      variant={isPosNfcActive ? "default" : "outline"}
                      className={isPosNfcActive
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-8 px-3 rounded-xl text-xs shadow-md animate-pulse"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200 border-none font-bold h-8 px-3 text-xs rounded-xl"
                      }
                      onClick={() => {
                        if (isPosNfcActive) {
                          stopNfcScan();
                          setIsPosNfcActive(false);
                          setShowQrFallback(false);
                        } else {
                          setIsPosNfcActive(true);
                          startNfcScan();
                        }
                      }}
                    >
                      <Nfc className="w-3.5 h-3.5 mr-1" />
                      {isPosNfcActive ? "NFC Aktif ✓" : "Aktifkan NFC"}
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'Canteen', label: '🛒 Belanja Kantin', desc: 'Debit Saldo' },
                      { id: 'TarikTunai', label: '💵 Tarik Uang Saku', desc: 'Pengambilan Cash' },
                      { id: 'TabunganKelas', label: '🎒 Setor Tabungan', desc: 'Program Wali Kelas' },
                    ].map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPosMode(m.id as any)}
                        className={`p-3 text-left rounded-2xl font-bold text-xs transition-all border ${
                          posMode === m.id
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-md scale-[1.01]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="font-extrabold">{m.label}</div>
                        <div className="text-[10px] opacity-80 mt-0.5">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Amount Input */}
                <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-700 block">
                    Nominal Transaksi (Rp)
                  </label>
                  <Input
                    type="number"
                    value={posAmountInput}
                    onChange={(e) => setPosAmountInput(e.target.value)}
                    placeholder="Masukkan nominal..."
                    className="bg-white text-xl font-black h-12 rounded-xl border-slate-300 text-emerald-800"
                  />
                  {/* Quick Preset Nominal Buttons */}
                  <div className="flex gap-1.5 flex-wrap pt-1">
                    {[2000, 5000, 10000, 15000, 20000, 50000].map(val => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setPosAmountInput(String(val))}
                        className="bg-white hover:bg-emerald-50 text-slate-700 font-bold text-[11px] px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs"
                      >
                        + Rp {val.toLocaleString('id-ID')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Active Indicator & Status */}
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full shrink-0 ${isNfcScanning ? 'bg-emerald-500 animate-ping' : 'bg-amber-500'}`} />
                    <div>
                      <span className="font-extrabold text-xs block">
                        {isNfcScanning ? '🟢 Scanner NFC Aktif & Standby' : '⚡ Scanner Belum Aktif'}
                      </span>
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                        Mode {posMode}: Tempelkan kartu NFC ke USB Reader / belakang HP Android.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {nfcMode === 'web-hid' && (
                      <Button size="sm" onClick={requestUsbDevice} className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs h-8 px-3 rounded-xl shadow-xs">
                        <Usb className="w-3.5 h-3.5 mr-1" /> Connect USB
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowQrFallback(prev => !prev)}
                      className="border-emerald-300 text-emerald-800 dark:text-emerald-200 font-bold text-xs h-8 px-3 rounded-xl"
                    >
                      <Camera className="w-3.5 h-3.5 mr-1" /> {showQrFallback ? 'Tutup Kamera' : 'Scan QR'}
                    </Button>
                  </div>
                </div>

                {/* Collapsible QR Scanner Camera */}
                {showQrFallback && (
                  <div className="p-4 rounded-2xl border border-teal-500/40 bg-card text-foreground shadow-lg space-y-2">
                    <div className="flex justify-between items-center text-xs font-bold text-teal-700 dark:text-teal-300">
                      <span>📷 Kamera Pemindai QR Code Kartu</span>
                      <button onClick={() => setShowQrFallback(false)} className="text-[10px] text-muted-foreground hover:text-foreground">Tutup</button>
                    </div>
                    <QrScannerCard
                      onScanSuccess={(text) => handleNfcTap(text)}
                      onScanFailure={() => {}}
                      isProcessing={false}
                      isScannerPaused={false}
                    />
                  </div>
                )}
              </Card>

              {/* Right Column: Live Recent POS Transactions Stream */}
              <Card className="lg:col-span-5 rounded-2xl border border-slate-200 shadow-sm bg-white dark:bg-slate-900 p-5 flex flex-col">
                <h3 className="font-black text-base text-slate-800 dark:text-slate-100 mb-3 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" /> Transaksi Terakhir POS
                </h3>

                <ScrollArea className="flex-1 max-h-[420px] pr-2">
                  {transactionsList.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs font-medium">
                      Belum ada transaksi hari ini.
                    </div>
                  ) : (
                    transactionsList.slice(0, 15).map(tx => (
                      <div
                        key={tx.id}
                        className="p-3 mb-2 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-white text-xs ${
                            tx.type === 'credit' ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}>
                            {tx.type === 'credit' ? '+' : '-'}
                          </div>
                          <div>
                            <span className="font-bold text-slate-800 block truncate max-w-[150px]">{tx.namaSiswa}</span>
                            <span className="text-[10px] text-slate-400 font-medium">{tx.category} • {format(new Date(tx.timestamp), 'HH:mm')}</span>
                          </div>
                        </div>
                        <span className={`font-black ${tx.type === 'credit' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {tx.type === 'credit' ? '+' : '-'} Rp {tx.amount.toLocaleString('id-ID')}
                        </span>
                      </div>
                    ))
                  )}
                </ScrollArea>
              </Card>
            </div>
          </div>
        )}

        {/* ─── TAB 3: TABUNGAN KELAS WALI KELAS ───────────────────────────────── */}
        {activeTab === 'tabungan' && (
          <div className="space-y-4">
            <Card className="rounded-2xl border border-slate-200 shadow-sm bg-white dark:bg-slate-900 p-5 space-y-5">

              {/* Identity Banner — Wali Kelas */}
              {isWaliKelas && (
                <div className="flex items-center gap-3 p-4 bg-purple-50 border border-purple-200 rounded-2xl">
                  <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center font-black text-lg shrink-0">
                    {String(displayName || 'WK').substring(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-black text-sm text-purple-900 truncate">{displayName || 'Wali Kelas'}</p>
                    <p className="text-purple-700 text-xs font-medium">
                      Wali Kelas · {myKelas ? (
                        <span className="font-black">Kelas {myKelas} ({tabunganStudents.length} santri)</span>
                      ) : (
                        <span className="text-rose-600 font-bold">Kelas belum dikonfigurasi — hubungi Admin</span>
                      )}
                    </p>
                  </div>
                  {myKelas && (
                    <span className="shrink-0 bg-purple-600 text-white font-black text-sm px-3 py-1.5 rounded-xl">
                      {myKelas}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-black text-lg text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-purple-600" /> Program Tabungan Kelas
                  </h3>
                  <p className="text-slate-500 text-xs font-medium mt-0.5">
                    {isWaliKelas
                      ? `Menampilkan santri kelas Anda${myKelas ? ` (${myKelas})` : ''} — ${tabunganStudents.length} santri`
                      : 'Pengelolaan tabungan rutin harian/mingguan santri oleh Wali Kelas & Admin.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-56 min-w-[180px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                    <Input
                      placeholder="Cari santri tabungan..."
                      value={tabunganSearchQuery}
                      onChange={(e) => setTabunganSearchQuery(e.target.value)}
                      className="pl-9 h-9 bg-slate-50 border-slate-200 text-xs font-medium rounded-xl"
                    />
                  </div>

                  {/* Admin: Filter kelas manual; Wali Kelas: tidak perlu filter */}
                  {!isWaliKelas && (
                    <Select value={tabunganKelasFilter} onValueChange={setTabunganKelasFilter}>
                      <SelectTrigger className="h-9 w-[150px] bg-slate-50 border-slate-200 rounded-xl font-bold text-xs">
                        <SelectValue placeholder="Filter Kelas" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Semua Kelas</SelectItem>
                        {classOptions.map(c => <SelectItem key={c} value={c}>Kelas {c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleExportTabunganExcel}
                    className="h-9 px-3 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl"
                  >
                    <Download size={14} className="mr-1.5" /> Export Excel
                  </Button>
                </div>
              </div>

              {/* Table Tabungan Santri */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="grid grid-cols-[2.5rem_1fr_5.5rem_7.5rem_7.5rem_9.5rem] bg-slate-50 px-4 py-3 border-b border-slate-200 text-[10px] font-black text-slate-500 uppercase tracking-wider items-center">
                  <span>#</span>
                  <span>NAMA SANTRI</span>
                  <span>KELAS</span>
                  <span>TABUNGAN BEBAS</span>
                  <span>TABUNGAN TARGET</span>
                  <span className="text-right">AKSI TABUNGAN</span>
                </div>

                <ScrollArea className="max-h-[500px]">
                  {visibleTabunganStudents.length === 0 ? (
                    <div className="p-10 text-center">
                      <BookOpen className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                      <p className="text-slate-500 text-sm font-bold">
                        {isWaliKelas && !myKelas ? 'Kelas Anda belum dikonfigurasi' : 'Tidak ada santri ditemukan'}
                      </p>
                      <p className="text-slate-400 text-xs mt-1">
                        {isWaliKelas && !myKelas
                          ? 'Minta Admin untuk mengatur assignedClass pada akun Anda.'
                          : 'Coba ubah kata kunci pencarian atau filter kelas.'}
                      </p>
                    </div>
                  ) : (
                    <>
                      {visibleTabunganStudents.map((s: any, idx: number) => {
                        const stId = s.id || s.nik || s.nisn;
                        const wallet = walletsMap.get(stId) || {
                          studentId: stId,
                          saldoUtama: 0,
                          limitHarian: 20000,
                          terpakaiHariIni: 0,
                          tabunganBebas: 0,
                          tabunganTarget: 0,
                          lastUpdated: '-',
                        };

                        return (
                          <div
                            key={stId || idx}
                            className="grid grid-cols-[2.5rem_1fr_5.5rem_7.5rem_7.5rem_9.5rem] px-4 py-3 border-b border-slate-100 hover:bg-slate-50 transition-colors items-center text-xs"
                          >
                            <span className="font-bold text-slate-400">{idx + 1}</span>

                            <div className="flex flex-col min-w-0 pr-2">
                              <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{s.nama}</span>
                              <span className="text-[10px] text-slate-400">Guru Wali: {s.guruHalaqah || '-'}</span>
                            </div>

                            <div>
                              <span className="bg-purple-100 text-purple-700 font-bold px-2 py-0.5 rounded text-[11px]">
                                {s.kelas || '-'}
                              </span>
                            </div>

                            <div>
                              <span className="font-black text-slate-800">
                                Rp {wallet.tabunganBebas.toLocaleString('id-ID')}
                              </span>
                            </div>

                            <div>
                              <span className="font-black text-purple-700">
                                Rp {wallet.tabunganTarget.toLocaleString('id-ID')}
                              </span>
                            </div>

                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                onClick={() => {
                                  setSelectedStudentForAction(s);
                                  setInputAmount('10000');
                                  setInputCatatan('');
                                  setInputTabunganCategory('Target');
                                  setIsSetorTabunganOpen(true);
                                }}
                                className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] h-7 px-2 rounded-lg shadow-xs"
                              >
                                <Plus size={11} className="mr-0.5" /> Setor
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedStudentForAction(s);
                                  setInputAmount('10000');
                                  setInputCatatan('');
                                  setInputTabunganCategory('Bebas');
                                  setIsTarikTabunganOpen(true);
                                }}
                                className="border-purple-300 text-purple-700 hover:bg-purple-50 font-bold text-[10px] h-7 px-2 rounded-lg"
                              >
                                <ArrowUpRight size={11} className="mr-0.5" /> Tarik
                              </Button>
                            </div>
                          </div>
                        );
                      })}

                      {tabunganStudents.length > visibleTabunganStudents.length && (
                        <div className="p-3 text-center border-t border-slate-100 bg-slate-50/50">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDisplayLimit(prev => prev + 50)}
                            className="text-xs font-bold text-slate-700 h-8 px-4 rounded-xl border-slate-300 hover:bg-slate-100"
                          >
                            Tampilkan 50 Santri Lagi ({tabunganStudents.length - visibleTabunganStudents.length} santri tersisa)...
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </ScrollArea>
              </div>
            </Card>
          </div>
        )}

        {/* ─── TAB 4: MUTASI TRANSAKSI ────────────────────────────────────────── */}
        {activeTab === 'mutasi' && (
          <div className="space-y-4">
            <Card className="rounded-2xl border border-slate-200 shadow-sm bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <h3 className="font-black text-base text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-blue-600" /> Riwayat Audit Mutasi Kas & Uang Saku
                </h3>
                <Button size="sm" onClick={handleExportExcel} variant="outline" className="font-bold text-xs h-8">
                  <Download size={14} className="mr-1" /> Download Excel
                </Button>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="grid grid-cols-[3rem_9rem_1fr_6rem_8rem_8rem_9rem] bg-slate-50 px-4 py-3 border-b border-slate-200 text-[10px] font-black text-slate-500 uppercase tracking-wider items-center">
                  <span>#</span>
                  <span>TANGGAL & WAKTU</span>
                  <span>NAMA SANTRI</span>
                  <span>KELAS</span>
                  <span>KATEGORI</span>
                  <span>NOMINAL</span>
                  <span>OPERATOR</span>
                </div>

                <ScrollArea className="max-h-[500px]">
                  {transactionsList.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-xs">Belum ada riwayat transaksi.</div>
                  ) : (
                    transactionsList.map((t, idx) => (
                      <div
                        key={t.id || idx}
                        className="grid grid-cols-[3rem_9rem_1fr_6rem_8rem_8rem_9rem] px-4 py-3 border-b border-slate-100 hover:bg-slate-50 transition-colors items-center text-xs"
                      >
                        <span className="font-bold text-slate-400">{idx + 1}</span>
                        <span className="text-[11px] text-slate-600 font-mono">
                          {format(new Date(t.timestamp), 'dd/MM/yyyy HH:mm')}
                        </span>
                        <span className="font-bold text-slate-800 truncate pr-2">{t.namaSiswa}</span>
                        <span className="text-slate-600 font-bold">{t.kelas || '-'}</span>
                        <div>
                          <Badge className="bg-slate-100 text-slate-700 text-[10px] font-bold border-none">
                            {t.category}
                          </Badge>
                        </div>
                        <div>
                          <span className={`font-black ${t.type === 'credit' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {t.type === 'credit' ? '+' : '-'} Rp {t.amount.toLocaleString('id-ID')}
                          </span>
                        </div>
                        <span className="text-slate-500 text-[11px] font-medium truncate">{t.operator}</span>
                      </div>
                    ))
                  )}
                </ScrollArea>
              </div>
            </Card>
          </div>
        )}

        </div>
      </main>

      {/* ─── DIALOG TOP-UP SALDO ────────────────────────────────────────────────── */}
      <Dialog open={isTopUpOpen} onOpenChange={setIsTopUpOpen}>
        <DialogContent className="sm:max-w-[420px] rounded-3xl p-6 bg-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <ArrowDownRight className="w-5 h-5 text-emerald-600" /> Top-Up Saldo Uang Saku
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-500">
              Tambah saldo dompet digital untuk <strong className="text-slate-800">{selectedStudentForAction?.nama}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Nominal Top-Up (Rp)</label>
              <Input
                type="number"
                value={inputAmount}
                onChange={(e) => setInputAmount(e.target.value)}
                placeholder="Masukkan nominal..."
                className="bg-slate-50 h-11 text-base font-black rounded-xl border-slate-300"
              />
              <div className="flex gap-1.5 flex-wrap pt-2">
                {[20000, 50000, 100000, 200000].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setInputAmount(String(val))}
                    className="bg-slate-100 hover:bg-emerald-50 text-slate-700 font-bold text-[11px] px-2.5 py-1 rounded-lg border"
                  >
                    Rp {val.toLocaleString('id-ID')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Catatan / Keterangan (Opsional)</label>
              <Input
                placeholder="Misal: Transfer Ortu via Bank..."
                value={inputCatatan}
                onChange={(e) => setInputCatatan(e.target.value)}
                className="bg-slate-50 h-9 text-xs font-medium rounded-xl border-slate-300"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { setIsTopUpOpen(false); setSelectedStudentForAction(null); }} className="rounded-xl font-bold text-xs border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer">
              Batal
            </Button>
            <Button onClick={handleTopUpSubmit} disabled={isProcessingTx} className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl">
              {isProcessingTx ? 'Memproses...' : 'Proses Top-Up 🚀'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG TARIK TUNAI ─────────────────────────────────────────────────── */}
      <Dialog open={isTarikTunaiOpen} onOpenChange={setIsTarikTunaiOpen}>
        <DialogContent className="sm:max-w-[420px] rounded-3xl p-6 bg-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <ArrowUpRight className="w-5 h-5 text-rose-600" /> Pengambilan Tunai Uang Saku
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-500">
              Pencatatan pengambilan uang saku tunai untuk <strong className="text-slate-800">{selectedStudentForAction?.nama}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Nominal Penarikan (Rp)</label>
              <Input
                type="number"
                value={inputAmount}
                onChange={(e) => setInputAmount(e.target.value)}
                placeholder="Masukkan nominal..."
                className="bg-slate-50 h-11 text-base font-black rounded-xl border-slate-300"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Catatan / Keperluan</label>
              <Input
                placeholder="Misal: Uang Saku Mingguan..."
                value={inputCatatan}
                onChange={(e) => setInputCatatan(e.target.value)}
                className="bg-slate-50 h-9 text-xs font-medium rounded-xl border-slate-300"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { setIsTarikTunaiOpen(false); setSelectedStudentForAction(null); }} className="rounded-xl font-bold text-xs border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer">
              Batal
            </Button>
            <Button onClick={handleTarikTunaiSubmit} disabled={isProcessingTx} className="bg-rose-600 hover:bg-rose-700 text-white font-black text-xs rounded-xl">
              {isProcessingTx ? 'Memproses...' : 'Proses Tarik Tunai 💵'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG SETOR TABUNGAN KELAS ───────────────────────────────────────── */}
      <Dialog open={isSetorTabunganOpen} onOpenChange={setIsSetorTabunganOpen}>
        <DialogContent className="sm:max-w-[420px] rounded-3xl p-6 bg-white dark:bg-slate-900 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-5 h-5 text-purple-600" /> Setoran Tabungan Kelas
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-500">
              Setor tabungan harian/mingguan untuk santri <strong className="text-slate-800 dark:text-slate-200">{selectedStudentForAction?.nama}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Kategori Tabungan</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInputTabunganCategory('Bebas')}
                  className={`p-2.5 text-center rounded-xl font-bold text-xs border transition-all ${
                    inputTabunganCategory === 'Bebas' ? 'bg-purple-600 text-white border-purple-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Tabungan Bebas
                </button>
                <button
                  type="button"
                  onClick={() => setInputTabunganCategory('Target')}
                  className={`p-2.5 text-center rounded-xl font-bold text-xs border transition-all ${
                    inputTabunganCategory === 'Target' ? 'bg-purple-600 text-white border-purple-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Tabungan Target/Rihlah
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Nominal Setoran (Rp)</label>
              <Input
                type="number"
                value={inputAmount}
                onChange={(e) => setInputAmount(e.target.value)}
                placeholder="Masukkan nominal..."
                className="bg-slate-50 dark:bg-slate-800 h-11 text-base font-black rounded-xl border-slate-300"
              />
              <div className="flex gap-1.5 flex-wrap pt-2">
                {[5000, 10000, 20000, 50000, 100000].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setInputAmount(String(val))}
                    className="bg-slate-100 hover:bg-purple-50 text-slate-700 font-bold text-[11px] px-2.5 py-1 rounded-lg border border-slate-200"
                  >
                    Rp {val.toLocaleString('id-ID')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Catatan / Keterangan (Opsional)</label>
              <Input
                placeholder="Misal: Tabungan Pekan Ke-2, Cicilan Rihlah..."
                value={inputCatatan}
                onChange={(e) => setInputCatatan(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 h-9 text-xs font-medium rounded-xl border-slate-300"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { setIsSetorTabunganOpen(false); setSelectedStudentForAction(null); }} className="rounded-xl font-bold text-xs border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer">
              Batal
            </Button>
            <Button onClick={handleSetorTabunganSubmit} disabled={isProcessingTx} className="bg-purple-600 hover:bg-purple-700 text-white font-black text-xs rounded-xl">
              {isProcessingTx ? 'Memproses...' : 'Simpan Setoran Tabungan 🎒'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG TARIK TABUNGAN KELAS ───────────────────────────────────────── */}
      <Dialog open={isTarikTabunganOpen} onOpenChange={setIsTarikTabunganOpen}>
        <DialogContent className="sm:max-w-[420px] rounded-3xl p-6 bg-white dark:bg-slate-900 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowUpRight className="w-5 h-5 text-amber-600" /> Penarikan Tabungan Santri
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-500">
              Cairkan atau tarik tabungan untuk santri <strong className="text-slate-800 dark:text-slate-200">{selectedStudentForAction?.nama}</strong>.
            </DialogDescription>
          </DialogHeader>

          {selectedStudentForAction && (
            <div className="space-y-4 py-2">
              {(() => {
                const stId = selectedStudentForAction.id || selectedStudentForAction.nik || selectedStudentForAction.nisn;
                const w = walletsMap.get(stId);
                const saldoBebas = w?.tabunganBebas || 0;
                const saldoTarget = w?.tabunganTarget || 0;
                return (
                  <div className="grid grid-cols-2 gap-2 p-3 bg-purple-50 dark:bg-purple-950/40 rounded-2xl border border-purple-200 dark:border-purple-800">
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Saldo Bebas</span>
                      <span className="text-sm font-black text-slate-800 dark:text-slate-200">
                        Rp {saldoBebas.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-purple-600 uppercase block">Saldo Target</span>
                      <span className="text-sm font-black text-purple-700 dark:text-purple-300">
                        Rp {saldoTarget.toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Pilih Kategori Tabungan Yang Ditarik</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setInputTabunganCategory('Bebas')}
                    className={`p-2.5 text-center rounded-xl font-bold text-xs border transition-all ${
                      inputTabunganCategory === 'Bebas' ? 'bg-purple-600 text-white border-purple-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Tabungan Bebas
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputTabunganCategory('Target')}
                    className={`p-2.5 text-center rounded-xl font-bold text-xs border transition-all ${
                      inputTabunganCategory === 'Target' ? 'bg-purple-600 text-white border-purple-600 shadow-sm' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Tabungan Target
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Nominal Penarikan (Rp)</label>
                <Input
                  type="number"
                  value={inputAmount}
                  onChange={(e) => setInputAmount(e.target.value)}
                  placeholder="Masukkan nominal..."
                  className="bg-slate-50 dark:bg-slate-800 h-11 text-base font-black rounded-xl border-slate-300"
                />
                <div className="flex gap-1.5 flex-wrap pt-2">
                  {[10000, 25000, 50000, 100000].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setInputAmount(String(val))}
                      className="bg-slate-100 hover:bg-purple-50 text-slate-700 font-bold text-[11px] px-2.5 py-1 rounded-lg border border-slate-200"
                    >
                      Rp {val.toLocaleString('id-ID')}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const stId = selectedStudentForAction.id || selectedStudentForAction.nik || selectedStudentForAction.nisn;
                      const w = walletsMap.get(stId);
                      const maxAmt = inputTabunganCategory === 'Bebas' ? (w?.tabunganBebas || 0) : (w?.tabunganTarget || 0);
                      setInputAmount(String(maxAmt));
                    }}
                    className="bg-purple-100 hover:bg-purple-200 text-purple-800 font-bold text-[11px] px-2.5 py-1 rounded-lg border border-purple-300"
                  >
                    Tarik Semua (Max)
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">Keperluan / Keterangan Penarikan</label>
                <Input
                  placeholder="Misal: Keperluan Rihlah Akhir Tahun, Biaya Lomba, dll..."
                  value={inputCatatan}
                  onChange={(e) => setInputCatatan(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-800 h-9 text-xs font-medium rounded-xl border-slate-300"
                />
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { setIsTarikTabunganOpen(false); setSelectedStudentForAction(null); }} className="rounded-xl font-bold text-xs border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer">
              Batal
            </Button>
            <Button onClick={handleTarikTabunganSubmit} disabled={isProcessingTx} className="bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl">
              {isProcessingTx ? 'Memproses...' : 'Konfirmasi Penarikan 💵'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG SET LIMIT HARIAN ───────────────────────────────────────────── */}
      <Dialog open={isSetLimitOpen} onOpenChange={setIsSetLimitOpen}>
        <DialogContent className="sm:max-w-[400px] rounded-3xl p-6 bg-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Sliders className="w-5 h-5 text-blue-600" /> Limit Jajan Harian
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-500">
              Batas maksimal pengeluaran harian santri <strong className="text-slate-800">{selectedStudentForAction?.nama}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <label className="text-xs font-bold text-slate-700 block mb-1">Maksimal Transaksi / Hari (Rp)</label>
            <Input
              type="number"
              value={inputLimit}
              onChange={(e) => setInputLimit(e.target.value)}
              className="bg-slate-50 h-10 font-black rounded-xl border-slate-300"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { setIsSetLimitOpen(false); setSelectedStudentForAction(null); }} className="rounded-xl font-bold text-xs border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer">
              Batal
            </Button>
            <Button onClick={handleSetLimitSubmit} className="bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl">
              Simpan Limit 👍
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG POS CONFIRMATION TAP NFC ───────────────────────────────────── */}
      <Dialog open={isPosConfirmOpen} onOpenChange={setIsPosConfirmOpen}>
        <DialogContent className="sm:max-w-[450px] rounded-3xl p-6 bg-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Nfc className="w-5 h-5 text-emerald-600" /> Konfirmasi Transaksi NFC
            </DialogTitle>
          </DialogHeader>

          {activePosStudent && (
            <div className="space-y-4 py-2">
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center text-lg uppercase shrink-0">
                  {activePosStudent.nama.substring(0, 2)}
                </div>
                <div>
                  <h4 className="font-black text-sm text-slate-900">{activePosStudent.nama}</h4>
                  <p className="text-xs text-slate-500 font-medium">
                    Kelas: {activePosStudent.kelas || '-'} • Saldo: <strong className="text-emerald-700">Rp {(walletsMap.get(activePosStudent.id || activePosStudent.nik || activePosStudent.nisn)?.saldoUtama || 0).toLocaleString('id-ID')}</strong>
                  </p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-black uppercase text-slate-400 block">Mode Transaksi</span>
                <span className="font-extrabold text-sm text-slate-800 block">{posMode}</span>
                <span className="text-xl font-black text-emerald-700 block mt-1">
                  Rp {parseInt(posAmountInput || '0', 10).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { setIsPosConfirmOpen(false); setActivePosStudent(null); }} className="rounded-xl font-bold text-xs border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer">
              Batal
            </Button>
            <Button
              onClick={async () => {
                if (!activePosStudent) return;
                const amt = parseInt(posAmountInput, 10);
                let cat: KasTransaction['category'] = 'Belanja Canteen';
                let type: 'credit' | 'debit' = 'debit';
                let isTab = false;

                if (posMode === 'TarikTunai') {
                  cat = 'Tarik Tunai';
                } else if (posMode === 'TabunganKelas') {
                  cat = 'Tabungan Kelas';
                  type = 'credit';
                  isTab = true;
                }

                const ok = await executeWalletTransaction(
                  activePosStudent,
                  type,
                  cat,
                  amt,
                  `POS NFC (${posMode})`,
                  isTab
                );

                if (ok) {
                  setIsPosConfirmOpen(false);
                  setActivePosStudent(null);
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl"
            >
              Eksekusi Transaksi POS ⚡
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG QUICK ACTION TAB 1 DOMPET SANTRI ─────────────────────────────── */}
      <Dialog open={isWalletQuickActionOpen} onOpenChange={setIsWalletQuickActionOpen}>
        <DialogContent className="sm:max-w-[440px] rounded-3xl p-6 bg-white dark:bg-slate-900 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-5 h-5 text-emerald-600" /> Dompet Santri
            </DialogTitle>
            <DialogDescription className="text-xs font-medium text-slate-500">
              Hasil Tap NFC Kartu Santri pada Tab Dompet Santri.
            </DialogDescription>
          </DialogHeader>

          {selectedStudentForAction && (
            <div className="space-y-4 py-2">
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center text-lg uppercase shrink-0">
                  {selectedStudentForAction.nama.substring(0, 2)}
                </div>
                <div>
                  <h4 className="font-black text-base text-slate-900 dark:text-white">{selectedStudentForAction.nama}</h4>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Kelas: {selectedStudentForAction.kelas || '-'} • Saldo: <strong className="text-emerald-700 dark:text-emerald-300">Rp {(walletsMap.get(selectedStudentForAction.id || selectedStudentForAction.nik || selectedStudentForAction.nisn)?.saldoUtama || 0).toLocaleString('id-ID')}</strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  onClick={() => {
                    setIsWalletQuickActionOpen(false);
                    setIsTopUpOpen(true);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs h-11 rounded-2xl flex items-center justify-center gap-1.5"
                >
                  <ArrowDownRight size={16} /> TopUp Saldo
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsWalletQuickActionOpen(false);
                    setIsTarikTunaiOpen(true);
                  }}
                  className="border-slate-200 text-slate-700 hover:bg-slate-100 font-black text-xs h-11 rounded-2xl flex items-center justify-center gap-1.5"
                >
                  <ArrowUpRight size={16} /> Tarik Cash
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsWalletQuickActionOpen(false);
                    const stId = selectedStudentForAction.id || selectedStudentForAction.nik || selectedStudentForAction.nisn;
                    const wallet = walletsMap.get(stId);
                    setInputLimit(String(wallet?.limitHarian || 20000));
                    setIsSetLimitOpen(true);
                  }}
                  className="border-slate-200 text-slate-700 hover:bg-slate-100 font-black text-xs h-11 rounded-2xl flex items-center justify-center gap-1.5"
                >
                  <Sliders size={16} /> Set Limit
                </Button>
                <Button
                  onClick={() => {
                    setIsWalletQuickActionOpen(false);
                    setActivePosStudent(selectedStudentForAction);
                    setIsPosConfirmOpen(true);
                  }}
                  className="bg-teal-600 hover:bg-teal-700 text-white font-black text-xs h-11 rounded-2xl flex items-center justify-center gap-1.5"
                >
                  <Nfc size={16} /> POS Kantin
                </Button>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => { setIsWalletQuickActionOpen(false); setSelectedStudentForAction(null); }} className="w-full rounded-2xl font-bold text-xs border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer">
              Batal / Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG ERROR / GAGAL TRANSAKSI (Pop-Up Tengah dengan Tombol Baik) ─── */}
      <Dialog open={txErrorModal.open} onOpenChange={(open) => setTxErrorModal(prev => ({ ...prev, open }))}>
        <DialogContent className="sm:max-w-[420px] rounded-3xl p-6 md:p-8 bg-white dark:bg-slate-900 shadow-2xl text-center flex flex-col items-center border border-rose-200 dark:border-rose-900">
          <div className="w-16 h-16 rounded-full bg-rose-100 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-3 shrink-0 animate-bounce-once">
            <AlertCircle className="w-9 h-9" />
          </div>

          <DialogHeader className="text-center items-center">
            <DialogTitle className="text-xl font-black text-rose-600 dark:text-rose-400">
              {txErrorModal.title || "Gagal Transaksi"}
            </DialogTitle>
          </DialogHeader>

          <div className="py-3 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 w-full my-2">
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200 leading-relaxed">
              {txErrorModal.message}
            </p>
          </div>

          <DialogFooter className="w-full sm:justify-center mt-2">
            <Button
              onClick={() => setTxErrorModal({ open: false, title: '', message: '' })}
              className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black text-sm h-11 rounded-2xl shadow-lg shadow-rose-600/20"
            >
              Baik, Saya Mengerti 👍
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
