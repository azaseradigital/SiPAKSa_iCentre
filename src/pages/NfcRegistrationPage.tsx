import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { useStudentData, type CachedStudent } from '@/hooks/useStudentData';
import { useNfcScanner, isIos, isAndroid } from '@/hooks/useNfcScanner';
import { normalizeUid, matchNfcUids } from '@/services/nfcService';
import { updateStudentD1 } from '@/services/studentSyncService';
import { updateStudentCacheLocally, getStudents } from '@/services/globalStudentCache';
import { getStudentDormitoryDisplay } from '@/utils/studentUtils';
import {
  ChevronLeft, Search, CreditCard, CheckCircle2, AlertCircle,
  Trash2, Usb, RefreshCw, Nfc, ShieldCheck, Zap, Volume2,
  VolumeX, ArrowRight, UserCheck, Sparkles, X, Check, Laptop,
  HelpCircle, Smartphone, AlertTriangle
} from 'lucide-react';

interface RecentPairing {
  id: string;
  studentName: string;
  studentClass: string;
  uid: string;
  time: string;
}

export default function NfcRegistrationPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirm = useConfirm();
  // HANYA santri aktif yang dimuat agar 100% sinkron dengan Database Santri resmi
  const { students, loading, refetchStudents } = useStudentData({ includeInactive: false });

  // State Utama
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [scannedUid, setScannedUid] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLembaga, setFilterLembaga] = useState<'all' | 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'>('all');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterAsrama, setFilterAsrama] = useState<'all' | 'asrama' | 'non_asrama'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unregistered' | 'registered'>('unregistered');
  const [isSaving, setIsSaving] = useState(false);
  const [isActivatingNfc, setIsActivatingNfc] = useState(false);
  const [autoSaveAndNext, setAutoSaveAndNext] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [recentPairings, setRecentPairings] = useState<RecentPairing[]>([]);

  // State untuk deteksi & pembersihan kartu orphan (kartu pada santri non-aktif / alumni)
  const [orphanCards, setOrphanCards] = useState<{ id: string; nama: string; nfcUid: string; status: string }[]>([]);
  const [isClearingOrphans, setIsClearingOrphans] = useState(false);

  // Ref untuk menghindari race-condition state saat event reader masuk
  const selectedStudentIdRef = useRef(selectedStudentId);
  selectedStudentIdRef.current = selectedStudentId;

  const autoSaveAndNextRef = useRef(autoSaveAndNext);
  autoSaveAndNextRef.current = autoSaveAndNext;

  const studentsRef = useRef(students);
  studentsRef.current = students;

  // ─── Audio Feedback Helpers ───────────────────────────────────────────────
  const playSuccessSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const audio = new Audio('/beep.mp3');
      audio.play().catch(() => {});
    } catch {}
  }, [soundEnabled]);

  const playWarningSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const audio = new Audio('/siren.wav');
      audio.play().catch(() => {});
    } catch {}
  }, [soundEnabled]);

  // ─── Helper Normalisasi Lembaga ───────────────────────────────────────────
  const getLembaga = useCallback((s: CachedStudent): 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA' | 'LAINNYA' => {
    const text = `${s.lembaga || ''} ${s.tingkat || ''}`.toUpperCase();
    if (text.includes('MTA')) return 'MTA';
    if (text.includes('SDITA') || text.includes('SD')) return 'SDITA';
    if (text.includes('SMPITA') || text.includes('SMP')) return 'SMPITA';
    if (text.includes('SMAITA') || text.includes('SMA')) return 'SMAITA';
    return 'LAINNYA';
  }, []);

  // Helper label & nomor identitas santri:
  // MTA: tetap menggunakan NIS
  // SEMUA lembaga lain (SDITA, SMPITA, SMAITA, dll): wajib menampilkan NISN
  const getStudentCodeDisplay = useCallback((s: CachedStudent): string => {
    const isMta = getLembaga(s) === 'MTA';
    if (isMta) {
      const code = s.nis || s.nisn;
      return code ? `· NIS: ${code}` : '';
    } else {
      // Semua lembaga selain MTA: tampilkan NISN (prioritaskan nisn, fallback ke nis jika terisi)
      const code = s.nisn || s.nis;
      return code ? `· NISN: ${code}` : '';
    }
  }, [getLembaga]);

  // Daftar kelas dinamis berdasarkan lembaga terpilih
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    students.forEach(s => {
      if (filterLembaga !== 'all' && getLembaga(s) !== filterLembaga) return;
      if (s.kelas && s.kelas.trim()) set.add(s.kelas.trim().toUpperCase());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [students, filterLembaga, getLembaga]);

  // ─── Filter Data Santri ───────────────────────────────────────────────────
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      // 1. Sanitasi: Bersihkan data sampah/dummy atau nama tidak valid
      if (!s.nama || typeof s.nama !== 'string' || s.nama.trim().length < 2) return false;
      const cleanName = s.nama.trim().toLowerCase();
      if (
        cleanName === 'test' ||
        cleanName.startsWith('test ') ||
        cleanName.includes('dummy') ||
        cleanName === 'undefined' ||
        cleanName === 'null' ||
        cleanName === 'santri baru'
      ) {
        return false;
      }

      // 2. Filter Lembaga
      if (filterLembaga !== 'all' && getLembaga(s) !== filterLembaga) return false;

      // 3. Filter Kelas
      if (filterClass !== 'all' && s.kelas?.trim().toUpperCase() !== filterClass) return false;

      // 4. Filter Status Kartu
      if (filterStatus === 'registered' && !s.nfcUid) return false;
      if (filterStatus === 'unregistered' && s.nfcUid) return false;

      // 5. Filter Asrama (Asrama vs Non Asrama)
      const dorm = (s.dormitory || 'Non Asrama').trim();
      const isNonAsrama = dorm.toLowerCase().includes('non');
      if (filterAsrama === 'asrama' && isNonAsrama) return false;
      if (filterAsrama === 'non_asrama' && !isNonAsrama) return false;

      // 6. Filter Pencarian (Nama, Kelas, Asrama, NISN, NIS, NIK, ID Santri, UID)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          s.nama.toLowerCase().includes(q) ||
          (s.kelas && s.kelas.toLowerCase().includes(q)) ||
          dorm.toLowerCase().includes(q) ||
          (s.nisn && s.nisn.toLowerCase().includes(q)) ||
          (s.nis && s.nis.toLowerCase().includes(q)) ||
          (s.nik && s.nik.toLowerCase().includes(q)) ||
          (s.id_santri && s.id_santri.toLowerCase().includes(q)) ||
          (s.nfcUid && s.nfcUid.toLowerCase().includes(q));
        if (!match) return false;
      }

      return true;
    }).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [students, filterLembaga, filterClass, filterStatus, filterAsrama, searchQuery, getLembaga]);

  // ─── Deteksi & Bersihkan Kartu Orphan Santri Non-Aktif ──────────────────────
  const checkOrphanCards = useCallback(async () => {
    try {
      const allData = await getStudents({ includeInactive: true });
      const activeIds = new Set(students.map(s => s.id));
      const orphans = allData.filter(s => !activeIds.has(s.id) && s.nfcUid);
      setOrphanCards(
        orphans.map(s => ({
          id: s.id,
          nama: s.nama,
          nfcUid: s.nfcUid!,
          status: s.status || 'Tidak Aktif',
        }))
      );
    } catch (e) {
      console.warn('[NfcRegistration] Gagal mengecek orphan cards:', e);
    }
  }, [students]);

  useEffect(() => {
    if (students.length > 0) {
      checkOrphanCards();
    }
  }, [students, checkOrphanCards]);

  const handleClearOrphanCards = async () => {
    const confirmed = await confirm({
      title: `Lepaskan ${orphanCards.length} kartu NFC dari santri non-aktif?`,
      description: 'Kartu fisik akan langsung bebas dan siap didaftarkan ke santri aktif.',
      confirmLabel: 'Lepaskan',
      tone: 'danger',
    });
    if (!confirmed) return;

    setIsClearingOrphans(true);
    try {
      for (const orphan of orphanCards) {
        updateStudentCacheLocally(orphan.id, { nfcUid: null });
        await updateStudentD1(orphan.id, { nfcUid: null });
      }
      playSuccessSound();
      toast({
        title: '✅ Kartu Non-Aktif Berhasil Dibersihkan',
        description: `${orphanCards.length} kartu NFC telah dilepaskan dan kini siap digunakan kembali.`,
        variant: 'success',
      });
      setOrphanCards([]);
      refetchStudents();
    } catch (err: any) {
      playWarningSound();
      toast({
        title: 'Gagal Melepaskan Kartu',
        description: err?.message,
        variant: 'destructive',
      });
    } finally {
      setIsClearingOrphans(false);
    }
  };

  const selectedStudent = useMemo(() => {
    return students.find(s => s.id === selectedStudentId) ?? null;
  }, [students, selectedStudentId]);

  // Statistik Registrasi Keseluruhan
  const stats = useMemo(() => {
    const total = students.length;
    const registered = students.filter(s => Boolean(s.nfcUid)).length;
    const unregistered = total - registered;
    const percentage = total > 0 ? Math.round((registered / total) * 100) : 0;
    return { total, registered, unregistered, percentage };
  }, [students]);

  // ─── Fungsi Utama: Pairing & Simpan Kartu ─────────────────────────────────
  const executePairing = useCallback(async (studentId: string, uidToPair: string) => {
    const currentStudents = studentsRef.current;
    const targetStudent = currentStudents.find(s => s.id === studentId);
    if (!targetStudent || !uidToPair) return;

    // 1. Cek apakah UID sudah dipakai oleh santri LAIN
    const duplicate = currentStudents.find(
      s => s.nfcUid && s.nfcUid.toUpperCase() === uidToPair.toUpperCase() && s.id !== studentId
    );

    if (duplicate) {
      playWarningSound();
      toast({
        title: '⚠️ Kartu Sudah Digunakan!',
        description: `Kartu ${uidToPair} sudah terdaftar atas nama ${duplicate.nama} (${duplicate.kelas}). Lepas terlebih dahulu jika ingin dipindahkan.`,
        variant: 'destructive',
        duration: 5000,
      });
      return;
    }

    setIsSaving(true);

    try {
      // 2. INSTANT OPTIMISTIC UPDATE: Update cache in-memory seketika
      // Ini memastikan UI dan pencarian langsung mendeteksi UID dalam 0 milidetik
      updateStudentCacheLocally(studentId, { nfcUid: uidToPair });

      // 3. Simpan ke Cloudflare D1 secara synchronous (menunggu respon nyata)
      const success = await updateStudentD1(studentId, { nfcUid: uidToPair });
      if (!success) {
        throw new Error('Gagal menyimpan ke database Cloudflare D1. Periksa koneksi.');
      }

      playSuccessSound();

      // Tambahkan ke log riwayat sesi ini
      setRecentPairings(prev => [
        {
          id: Date.now().toString(),
          studentName: targetStudent.nama,
          studentClass: targetStudent.kelas || '-',
          uid: uidToPair,
          time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        },
        ...prev.slice(0, 9),
      ]);

      // 4. Jika MODE KILAT (Auto-Save & Next) aktif:
      if (autoSaveAndNextRef.current) {
        // Cari santri berikutnya yang belum memiliki kartu dalam daftar yang sedang ditampilkan
        const nextCandidate = filteredStudents.find(
          s => s.id !== studentId && !s.nfcUid
        );

        if (nextCandidate) {
          setSelectedStudentId(nextCandidate.id);
          setScannedUid(null);
          toast({
            title: '✅ Kartu Berhasil Dikaitkan',
            description: `${targetStudent.nama} selesai. Lanjut otomatis ke: ${nextCandidate.nama}`,
            variant: 'success',
            duration: 3000,
          });
        } else {
          // Semua santri di filter ini sudah beres
          setSelectedStudentId(null);
          setScannedUid(null);
          toast({
            title: '🎉 Alhamdulillah, Selesai!',
            description: `Kartu ${uidToPair} dikaitkan ke ${targetStudent.nama}. Semua santri di daftar ini sudah memiliki kartu!`,
            variant: 'success',
            duration: 4000,
          });
        }
      } else {
        // Mode manual: tetap di santri saat ini
        toast({
          title: '✅ Kartu Berhasil Dikaitkan',
          description: `Kartu ${uidToPair} telah dikaitkan dengan ${targetStudent.nama}.`,
          variant: 'success',
          duration: 3000,
        });
        setScannedUid(null);
      }
    } catch (err: any) {
      playWarningSound();
      toast({
        title: 'Gagal Menyimpan Kartu',
        description: err?.message || 'Terjadi kesalahan sistem.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  }, [filteredStudents, playSuccessSound, playWarningSound, toast]);

  // ─── Handler Pembacaan Kartu NFC (USB / WebNFC / Wedge) ───────────────────
  const handleUidRead = useCallback((rawUid: string) => {
    const uid = normalizeUid(rawUid);
    const currentStudents = studentsRef.current;
    const currentSelectedId = selectedStudentIdRef.current;

    // KASUS A: Santri SUDAH dipilih di layar
    if (currentSelectedId) {
      // Cek apakah UID sudah dipakai santri lain (mendukung konversi Hex/Desimal & Little-Endian)
      const existingOther = currentStudents.find(
        s => matchNfcUids(s.nfcUid, uid) && s.id !== currentSelectedId
      );

      if (existingOther) {
        playWarningSound();
        toast({
          title: '⚠️ Kartu Milik Santri Lain',
          description: `Kartu ini (${uid}) sudah terdaftar atas nama ${existingOther.nama} (${existingOther.kelas}).`,
          variant: 'warning',
          duration: 4500,
        });
        setScannedUid(uid);
        return;
      }

      // Jika Mode Kilat aktif -> Langsung simpan & maju ke santri berikutnya!
      if (autoSaveAndNextRef.current) {
        executePairing(currentSelectedId, uid);
      } else {
        // Mode manual: tunggu konfirmasi tombol
        setScannedUid(uid);
        playSuccessSound();
        toast({
          title: '💳 Kartu Siap Dikaitkan',
          description: `UID: ${uid}. Klik tombol "Simpan & Kaitkan" di bawah.`,
          variant: 'success',
          duration: 2500,
        });
      }
      return;
    }

    // KASUS B: Belum ada santri yang dipilih (Tap kartu duluan)
    // 1. Cek apakah kartu ini SUDAH terdaftar pada salah satu santri (Reverse Lookup)
    const registeredOwner = currentStudents.find(
      s => matchNfcUids(s.nfcUid, uid)
    );

    if (registeredOwner) {
      playSuccessSound();
      setSelectedStudentId(registeredOwner.id);
      setScannedUid(uid);
      toast({
        title: '🔍 Kartu Terdeteksi',
        description: `Kartu ${uid} adalah milik ${registeredOwner.nama} (${registeredOwner.kelas}).`,
        variant: 'default',
        duration: 3500,
      });
      return;
    }

    // 2. Kartu baru belum terdaftar -> Siapkan untuk di-pair dengan santri yang akan diklik
    setScannedUid(uid);
    playSuccessSound();
    toast({
      title: '💳 Kartu Baru Terbaca',
      description: `UID: ${uid}. Silakan pilih santri dari daftar di samping untuk mengaitkan.`,
      variant: 'default',
      duration: 3500,
    });
  }, [executePairing, playSuccessSound, playWarningSound, toast]);

  // Hook Scanner
  const { mode, isScanning, error: nfcError, hidDevice, startScan, stopScan, requestDevice } = useNfcScanner(handleUidRead);

  // Auto-start scanning saat halaman dibuka khusus mode USB WebHID
  // (Web NFC di HP memerlukan interaksi klik langsung tombol dari pengguna)
  useEffect(() => {
    if (mode === 'web-hid' && !isScanning && !nfcError) {
      startScan().catch(() => {});
    }
  }, [mode, isScanning, nfcError, startScan]);

  // ─── Hapus Kartu dari Santri ──────────────────────────────────────────────
  const handleRemoveNfc = async (studentId: string, studentName: string) => {
    const confirmed = await confirm({
      title: `Lepas kartu NFC dari ${studentName}?`,
      confirmLabel: 'Lepas',
      tone: 'danger',
    });
    if (!confirmed) return;

    setIsSaving(true);
    try {
      // Optimistic update
      updateStudentCacheLocally(studentId, { nfcUid: null });
      const success = await updateStudentD1(studentId, { nfcUid: null });
      if (!success) throw new Error('Gagal menghapus kartu di server');

      toast({
        title: '🗑️ Kartu Dihapus',
        description: `Kartu NFC santri ${studentName} telah dinonaktifkan.`,
      });

      if (selectedStudentId === studentId) {
        setScannedUid(null);
      }
    } catch (err: any) {
      toast({ title: 'Gagal Menghapus Kartu', description: err?.message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-3 sm:p-5 lg:p-6 space-y-4">

      {/* ─── HEADER BAR: COMPACT & ELEGAN ─── */}
      <header className="rounded-2xl border border-border bg-card px-4 py-3.5 sm:px-6 sm:py-4 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

          {/* Left: Title & Reader Status */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/absen')}
              title="Kembali ke Presensi"
              className="p-2.5 rounded-xl bg-muted hover:bg-muted/70 border border-border transition-all text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft size={20} />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
                  <CreditCard className="text-indigo-600 dark:text-indigo-400" size={22} />
                  Registrasi Kartu NFC Santri
                </h1>
                {/* Live Scanner Badge */}
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {mode === 'web-nfc' ? '📱 Web NFC Aktif' : '🔌 USB & Keyboard Wedge Siap'}
                </span>
                {/* SSOT Sync Badge */}
                <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                  <UserCheck size={13} className="text-indigo-600 dark:text-indigo-400" />
                  Sinkron Santri Aktif
                </span>
              </div>
              <p className="text-xs text-muted-foreground font-medium">
                Pondok Pesantren Islamic Centre At-Tauhid · Sistem Akses Kartu Cerdas
              </p>
            </div>
          </div>

          {/* Right: Controls & Mini Progress */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Mode Kilat Toggle */}
            <button
              onClick={() => setAutoSaveAndNext(!autoSaveAndNext)}
              title="Saat aktif, kartu yang ditempel langsung disimpan & otomatis pindah ke santri berikutnya"
              className={[
                'flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border',
                autoSaveAndNext
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-700 dark:text-amber-300 shadow-lg shadow-amber-500/10'
                  : 'bg-muted border-border text-muted-foreground hover:text-foreground',
              ].join(' ')}
            >
              <Zap size={15} className={autoSaveAndNext ? 'text-amber-500 fill-amber-500' : ''} />
              <span>Mode Kilat: {autoSaveAndNext ? 'AKTIF' : 'MANUAL'}</span>
            </button>

            {/* Audio Toggle */}
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? 'Matikan Suara Beep' : 'Aktifkan Suara Beep'}
              className="p-2 rounded-xl bg-muted hover:bg-muted/70 border border-border text-muted-foreground hover:text-foreground transition-all"
            >
              {soundEnabled ? <Volume2 size={16} className="text-emerald-600 dark:text-emerald-400" /> : <VolumeX size={16} className="text-muted-foreground" />}
            </button>

            {/* Refresh Data Button */}
            <button
              onClick={() => refetchStudents()}
              disabled={loading}
              title="Muat Ulang Data Santri"
              className="p-2 rounded-xl bg-muted hover:bg-muted/70 border border-border text-muted-foreground hover:text-foreground transition-all disabled:opacity-40"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''} />
            </button>

            {/* Compact Progress */}
            <div className="hidden md:flex items-center gap-3 pl-3 border-l border-border">
              <div className="text-right">
                <div className="text-xs font-bold text-foreground">
                  {stats.registered} <span className="text-muted-foreground font-normal">/ {stats.total} Santri</span>
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">{stats.percentage}% Terdaftar</div>
              </div>
              <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
                  style={{ width: `${stats.percentage}%` }}
                />
              </div>
            </div>
          </div>

        </div>
      </header>

      {/* ─── BANNER AUDIT & BERSIHKAN KARTU SANTRI NON-AKTIF (ORPHAN) ─── */}
      {orphanCards.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-lg animate-fadeIn">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0">
              <AlertCircle size={20} />
            </div>
            <div>
              <p className="font-extrabold text-foreground text-sm">
                Ditemukan {orphanCards.length} Kartu Tertaut pada Santri Non-Aktif / Alumni
              </p>
              <p className="text-amber-700/80 dark:text-amber-200/80 text-xs mt-0.5">
                Kartu-kartu ini masih terdaftar atas nama santri yang sudah lulus atau tidak aktif. Bersihkan agar nomor kartu fisiknya bebas dan dapat dipasangkan ke santri aktif baru.
              </p>
            </div>
          </div>
          <button
            onClick={handleClearOrphanCards}
            disabled={isClearingOrphans}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold transition-all shrink-0 flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 disabled:opacity-50"
          >
            <Trash2 size={15} />
            {isClearingOrphans ? 'Melepaskan...' : `Lepas ${orphanCards.length} Kartu Non-Aktif`}
          </button>
        </div>
      )}

      {/* ─── MAIN WORKSPACE: 2 COLUMNS BALANCED ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* ════════════════════════════════════════════════════════════════════
            KOLOM KIRI: VIRTUAL CARD PREVIEW & SCAN CONTROL (5 COLS)
        ════════════════════════════════════════════════════════════════════ */}
        <div className="lg:col-span-5 space-y-4">

          {/* VIRTUAL SMART CARD MOCKUP */}
          <div
            className="relative rounded-2xl p-5 overflow-hidden transition-all shadow-2xl border border-white/15"
            style={{
              background: selectedStudent
                ? 'linear-gradient(135deg, #1e1b4b 0%, #172554 45%, #064e3b 100%)'
                : 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            }}
          >
            {/* Hologram card glow */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />

            {/* Top row card: Chip + Lembaga */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-7 rounded-md bg-amber-400/80 border border-amber-300 shadow-inner flex items-center justify-center">
                  <div className="w-6 h-4 border border-amber-600/60 rounded-[3px] flex items-center justify-center">
                    <span className="text-[8px] font-bold text-amber-950 font-mono">CHIP</span>
                  </div>
                </div>
                <div className="text-[10px] tracking-wider text-slate-300 font-bold uppercase">
                  {selectedStudent ? getLembaga(selectedStudent) : 'KARTU SANTRI'}
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-mono font-semibold">
                <Nfc size={18} className={scannedUid ? 'text-emerald-400 animate-pulse' : 'text-slate-400'} />
                <span className={scannedUid ? 'text-emerald-300' : 'text-slate-400'}>
                  {scannedUid ? 'NFC READ' : 'NFC ID'}
                </span>
              </div>
            </div>

            {/* Middle: Student Identity */}
            <div className="space-y-1 mb-5">
              <div className="text-[10px] uppercase tracking-widest text-indigo-300 font-semibold">
                {selectedStudent ? 'Santri Terpilih' : 'Status Pairing'}
              </div>
              <h2 className="text-xl font-extrabold text-white tracking-tight truncate">
                {selectedStudent ? selectedStudent.nama : 'Pilih Santri di Samping'}
              </h2>
              <p className="text-xs text-slate-300">
                {selectedStudent
                  ? `Kelas ${selectedStudent.kelas || '-'} · ${getStudentDormitoryDisplay(selectedStudent)} ${getStudentCodeDisplay(selectedStudent)}`
                  : 'Atau tempelkan kartu NFC ke scanner terlebih dahulu'}
              </p>
            </div>

            {/* Bottom Card: UID Display */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block mb-0.5">
                  Nomor Kartu (UID)
                </span>
                <span className="font-mono text-base font-extrabold tracking-wider text-emerald-400">
                  {scannedUid ? (
                    scannedUid
                  ) : selectedStudent?.nfcUid ? (
                    selectedStudent.nfcUid
                  ) : (
                    <span className="text-slate-500 font-normal text-xs">Belum Ada Kartu</span>
                  )}
                </span>
              </div>

              {selectedStudent && (
                <button
                  onClick={() => { setSelectedStudentId(null); setScannedUid(null); }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-slate-300 transition-colors"
                >
                  Ganti Santri
                </button>
              )}
            </div>
          </div>

          {/* SCANNER CONTROLLER CARD */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                {mode === 'web-nfc' || isAndroid() ? (
                  <Smartphone size={15} className="text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Laptop size={15} className="text-indigo-600 dark:text-indigo-400" />
                )}
                {mode === 'web-nfc' || isAndroid() ? 'Sensor NFC HP' : 'Zona Scanner NFC'}
              </span>
              <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${
                mode === 'web-nfc' && !isScanning ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  mode === 'web-nfc' && !isScanning ? 'bg-amber-500' : 'bg-emerald-500 animate-ping'
                }`} />
                {mode === 'web-nfc'
                  ? isScanning
                    ? 'NFC HP Mendengarkan'
                    : 'Perlu Diaktifkan'
                  : 'Siap Menerima Kartu'}
              </span>
            </div>

            {/* Mobile Web NFC Controls */}
            {mode === 'web-nfc' && (
              <div className="space-y-2">
                {!isScanning ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setIsActivatingNfc(true);
                      try {
                        await startScan();
                        toast({
                          title: '📡 Sensor NFC HP Aktif!',
                          description: 'Tempelkan kartu santri ke bagian belakang (kamera/punggung) HP sekarang.',
                          variant: 'default',
                        });
                      } catch (err: any) {
                        toast({
                          title: 'NFC Belum Aktif',
                          description: err.message || 'Pastikan izin NFC diizinkan dan sensor NFC HP aktif.',
                          variant: 'destructive',
                        });
                      } finally {
                        setIsActivatingNfc(false);
                      }
                    }}
                    disabled={isActivatingNfc}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-900/30 flex items-center justify-center gap-2.5 transition-all transform active:scale-[0.98]"
                  >
                    <Nfc size={18} className="animate-pulse" />
                    {isActivatingNfc ? 'Meminta Izin Sensor NFC...' : '📡 Aktifkan Scanner NFC HP'}
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-between gap-3 animate-pulse">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="relative flex h-3 w-3 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 truncate">Sensor NFC HP Aktif</p>
                        <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 truncate">Tempelkan kartu di belakang HP</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopScan();
                        toast({ title: 'Sensor NFC HP Dinonaktifkan' });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-700 dark:text-red-300 text-xs font-bold transition-colors shrink-0"
                    >
                      Hentikan
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* iOS Informational Notice */}
            {isIos() && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-200 text-xs flex items-start gap-2.5">
                <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">Perangkat iOS (iPhone/iPad) Terdeteksi</p>
                  <p className="text-[11px] text-amber-700/80 dark:text-amber-200/80 leading-relaxed">
                    Browser iOS (Safari/Chrome iOS) tidak mengizinkan akses Web NFC. Untuk men-scan langsung via HP, gunakan <strong>HP Android dengan Google Chrome</strong>, atau hubungkan USB NFC Reader di PC/Laptop.
                  </p>
                </div>
              </div>
            )}

            {/* Unsupported Android / PC info */}
            {mode === 'unsupported' && !isIos() && (
              <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-muted-foreground text-xs space-y-1">
                <p className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                  <HelpCircle size={14} /> Panduan NFC HP
                </p>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Buka aplikasi ini di <strong>Google Chrome Android</strong> dan pastikan fitur <strong>NFC</strong> di menu Pengaturan HP Anda sudah dalam keadaan <strong>Aktif (ON)</strong>.
                </p>
              </div>
            )}

            {/* USB Device Picker if WebHID without active device */}
            {mode === 'web-hid' && !hidDevice && (
              <button
                onClick={requestDevice}
                className="w-full py-2 px-3 rounded-xl bg-indigo-500/10 border border-indigo-400/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-500/20 transition-colors flex items-center justify-center gap-2"
              >
                <Usb size={15} /> Hubungkan USB Reader (Khusus WebHID)
              </button>
            )}

            {/* Tap Banner */}
            <div className="rounded-xl border border-dashed border-border bg-muted/40 p-4 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-indigo-500/10 border border-indigo-500/30 mx-auto flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <Nfc size={26} className={scannedUid ? 'text-emerald-600 dark:text-emerald-400 animate-bounce' : 'animate-pulse'} />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">
                  {scannedUid
                    ? `UID Kartu Terbaca: ${scannedUid}`
                    : mode === 'web-nfc' && !isScanning
                    ? 'Klik "Aktifkan Scanner NFC HP" di Atas'
                    : 'Tempelkan Kartu NFC Sekarang'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {autoSaveAndNext && selectedStudent
                    ? '⚡ Mode Kilat: Kartu akan otomatis disimpan & beralih ke santri berikutnya'
                    : 'Mendukung USB Reader (Keyboard & HID) serta HP Android'}
                </p>
              </div>

              {/* Manual Input Fallback */}
              <div className="pt-2">
                <input
                  type="text"
                  data-nfc-scan="true"
                  placeholder="Atau ketik UID manual di sini lalu tekan Enter..."
                  value={scannedUid || ''}
                  onChange={(e) => setScannedUid(e.target.value.trim().toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && scannedUid && selectedStudentId) {
                      executePairing(selectedStudentId, scannedUid);
                    }
                  }}
                  className="w-full text-center text-xs font-mono bg-background border border-border rounded-lg px-3 py-2 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-indigo-500 transition-colors"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              {/* Tombol Simpan Manual (Terlihat jika mode manual atau santri & kartu sudah siap) */}
              <button
                onClick={() => {
                  if (selectedStudentId && scannedUid) {
                    executePairing(selectedStudentId, scannedUid);
                  }
                }}
                disabled={!selectedStudentId || !scannedUid || isSaving}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2"
              >
                {isSaving ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    Menyimpan ke Database...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    {selectedStudent
                      ? `Simpan & Kaitkan ke ${selectedStudent.nama}`
                      : 'Pilih Santri Terlebih Dahulu'}
                  </>
                )}
              </button>

              {/* Tombol Hapus jika santri sudah punya kartu terpasang */}
              {selectedStudent?.nfcUid && (
                <button
                  onClick={() => handleRemoveNfc(selectedStudent.id, selectedStudent.nama)}
                  disabled={isSaving}
                  className="w-full py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-700 dark:text-red-300 font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <Trash2 size={14} /> Lepas Kartu dari Santri Ini
                </button>
              )}
            </div>
          </div>

          {/* RECENT PAIRINGS LOG (SESI INI) */}
          {recentPairings.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-foreground">
                <span className="flex items-center gap-1.5">
                  <UserCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
                  Baru Saja Didaftarkan ({recentPairings.length})
                </span>
                <button
                  onClick={() => setRecentPairings([])}
                  className="text-[10px] text-muted-foreground hover:text-foreground"
                >
                  Bersihkan
                </button>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {recentPairings.map(rp => (
                  <div
                    key={rp.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/50 text-xs border border-border"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-bold text-foreground truncate">{rp.studentName}</p>
                      <p className="text-[10px] text-muted-foreground">Kelas {rp.studentClass} · {rp.time}</p>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0 bg-emerald-500/10 px-2 py-0.5 rounded">
                      {rp.uid}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* ════════════════════════════════════════════════════════════════════
            KOLOM KANAN: DAFTAR SANTRI & FILTER CERDAS (7 COLS)
        ════════════════════════════════════════════════════════════════════ */}
        <div className="lg:col-span-7 rounded-2xl border border-border bg-card overflow-hidden flex flex-col">

          {/* FILTER & SEARCH HEADER */}
          <div className="p-4 sm:p-5 border-b border-border space-y-3.5 bg-muted/40">

            {/* Row 1: Filter Lembaga & Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              
              {/* Tab Lembaga Resmi */}
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
                {(['all', 'MTA', 'SDITA', 'SMPITA', 'SMAITA'] as const).map(lem => (
                  <button
                    key={lem}
                    onClick={() => { setFilterLembaga(lem); setFilterClass('all'); }}
                    className={[
                      'px-2.5 py-1 rounded-lg text-xs font-bold transition-all whitespace-nowrap',
                      filterLembaga === lem
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                        : 'bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/70',
                    ].join(' ')}
                  >
                    {lem === 'all' ? 'Semua Lembaga' : lem}
                  </button>
                ))}
              </div>

              {/* Status Pills */}
              <div className="flex items-center gap-1 bg-muted p-1 rounded-xl border border-border self-start sm:self-auto">
                <button
                  onClick={() => setFilterStatus('unregistered')}
                  className={[
                    'px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5',
                    filterStatus === 'unregistered'
                      ? 'bg-amber-500 text-slate-950 font-extrabold shadow'
                      : 'text-muted-foreground hover:text-foreground',
                  ].join(' ')}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  Belum Ada ({stats.unregistered})
                </button>
                <button
                  onClick={() => setFilterStatus('registered')}
                  className={[
                    'px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5',
                    filterStatus === 'registered'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-muted-foreground hover:text-foreground',
                  ].join(' ')}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Sudah Ada ({stats.registered})
                </button>
                <button
                  onClick={() => setFilterStatus('all')}
                  className={[
                    'px-2.5 py-1 rounded-lg text-xs font-bold transition-all',
                    filterStatus === 'all' ? 'bg-indigo-600 text-white shadow' : 'text-muted-foreground hover:text-foreground',
                  ].join(' ')}
                >
                  Semua
                </button>
              </div>

            </div>

            {/* Row 2: Search Input & Class Dropdown */}
            <div className="flex flex-col sm:flex-row items-center gap-2.5">
              
              {/* Search Bar */}
              <div className="relative flex-1 w-full">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Cari nama santri, NISN, NIS, NIK, atau scan kartu..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl pl-9 pr-9 py-2 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-indigo-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Class Dropdown */}
              {availableClasses.length > 0 && (
                <select
                  value={filterClass}
                  onChange={e => setFilterClass(e.target.value)}
                  className="w-full sm:w-32 bg-background border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="all" className="bg-popover text-popover-foreground">Semua Kelas</option>
                  {availableClasses.map(cls => (
                    <option key={cls} value={cls} className="bg-popover text-popover-foreground">
                      Kelas {cls}
                    </option>
                  ))}
                </select>
              )}

              {/* Asrama / Non Asrama Dropdown */}
              <select
                value={filterAsrama}
                onChange={e => setFilterAsrama(e.target.value as any)}
                className="w-full sm:w-36 bg-background border border-border rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="all" className="bg-popover text-popover-foreground">Semua Hunian</option>
                <option value="asrama" className="bg-popover text-sky-700 dark:text-sky-300">🏢 Asrama</option>
                <option value="non_asrama" className="bg-popover text-muted-foreground">🏠 Non Asrama</option>
              </select>

            </div>

            {/* Notification Banner jika UID sudah di-scan tapi belum ada santri yang dipilih */}
            {scannedUid && !selectedStudentId && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs text-amber-700 dark:text-amber-300 animate-fadeIn">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-amber-500" />
                  <span>
                    Kartu <strong>{scannedUid}</strong> siap! Klik <strong>"Kaitkan"</strong> pada nama santri di bawah.
                  </span>
                </div>
                <button
                  onClick={() => setScannedUid(null)}
                  className="text-muted-foreground hover:text-foreground text-xs underline"
                >
                  Batal
                </button>
              </div>
            )}

          </div>

          {/* LIST SANTRI SCROLLABLE */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2 max-h-[580px]">
            {loading ? (
              <div className="text-center py-16 space-y-2">
                <RefreshCw size={24} className="animate-spin text-indigo-600 dark:text-indigo-400 mx-auto" />
                <p className="text-xs text-muted-foreground">Memuat data santri dari database...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="text-center py-16 space-y-2">
                <AlertCircle size={28} className="text-muted-foreground mx-auto" />
                <p className="text-sm font-bold text-foreground">Tidak ada santri yang sesuai</p>
                <p className="text-xs text-muted-foreground">Coba ubah kata kunci pencarian atau filter status.</p>
              </div>
            ) : (
              filteredStudents.map(s => {
                const isSelected = s.id === selectedStudentId;
                const hasNfc = Boolean(s.nfcUid);
                const lembagaName = getLembaga(s);

                return (
                  <div
                    key={s.id}
                    onClick={() => {
                      setSelectedStudentId(s.id);
                      // Jika sudah ada UID yang di-scan duluan, langsung pair!
                      if (scannedUid && !hasNfc) {
                        executePairing(s.id, scannedUid);
                      }
                    }}
                    className={[
                      'p-3 sm:p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3',
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-500/60 shadow-lg'
                        : hasNfc
                        ? 'bg-emerald-500/5 border-emerald-500/20 hover:bg-emerald-500/10'
                        : 'bg-muted/40 border-border hover:bg-muted',
                    ].join(' ')}
                  >
                    {/* Left: Avatar + Info */}
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Initial Avatar */}
                      <div className={[
                        'w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0',
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : hasNfc
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : 'bg-muted text-muted-foreground',
                      ].join(' ')}>
                        {s.nama.charAt(0).toUpperCase()}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-extrabold text-foreground text-xs sm:text-sm truncate">
                            {s.nama}
                          </p>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-muted text-muted-foreground">
                            {lembagaName}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate flex items-center gap-1.5 flex-wrap">
                          <span>Kelas {s.kelas || '-'}</span>
                          <span>·</span>
                          <span className={getStudentDormitoryDisplay(s) !== 'Non Asrama' ? 'text-sky-600 dark:text-sky-400 font-semibold' : 'text-muted-foreground'}>
                            {getStudentDormitoryDisplay(s)}
                          </span>
                          <span>{getStudentCodeDisplay(s)}</span>
                        </p>
                      </div>
                    </div>

                    {/* Right: Badge Status & Action Button */}
                    <div className="flex items-center gap-2 shrink-0">
                      {hasNfc ? (
                        <>
                          <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-mono font-bold border border-emerald-500/30">
                            {s.nfcUid}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveNfc(s.id, s.nama);
                            }}
                            title="Hapus Kartu NFC"
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      ) : scannedUid ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedStudentId(s.id);
                            executePairing(s.id, scannedUid);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1"
                        >
                          <Zap size={13} /> Kaitkan Kartu
                        </button>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedStudentId(s.id);
                          }}
                          className={[
                            'px-3 py-1.5 rounded-lg text-xs font-bold transition-all',
                            isSelected
                              ? 'bg-indigo-600 text-white'
                              : 'bg-muted hover:bg-muted/70 text-muted-foreground hover:text-foreground',
                          ].join(' ')}
                        >
                          {isSelected ? 'Dipilih' : 'Pilih'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* List Footer Info */}
          <div className="p-3 border-t border-border bg-muted/40 text-center text-[11px] text-muted-foreground flex items-center justify-between px-4">
            <span>Menampilkan {filteredStudents.length} dari {students.length} santri</span>
            <span className="text-indigo-600 dark:text-indigo-400">Pondok Pesantren At-Tauhid</span>
          </div>

        </div>

      </div>

    </div>
  );
}
