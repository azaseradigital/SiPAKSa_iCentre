import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, LogOut, Menu } from 'lucide-react';
import NotificationBell from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';
import { RefreshButton } from './layout/RefreshButton';
import { useAuth } from '@/contexts/AuthContext';
import { SidebarProvider, SidebarInset, useSidebar } from '@/components/ui/sidebar';
import AppSidebar from './AppSidebar';
import { cn } from '@/lib/utils';
import { auth } from '@/firebase-config';
import { signOut } from 'firebase/auth';
import { useToast } from '@/components/ui/use-toast';
import { LembagaSelector } from './LembagaSelector';

// Page title mapping
const pageTitles: Record<string, string> = {
  '/home': 'Beranda',
  '/dashboard': 'Dashboard',
  '/pelanggaran': 'Pelanggaran',
  '/muroqobah': 'Muroqobah',
  '/muroqobah-report': 'Rekap Muroqobah',
  '/absen': 'Presensi Santri',
  '/nfc-absen': 'Presensi Santri',
  '/nfc-registrasi': 'Registrasi Kartu NFC',
  '/absen-ptk': 'Presensi Kegiatan PTK',
  '/absen-ptk-dashboard': 'Dashboard Presensi PTK',
  '/students': 'Data Santri',
  '/profile': 'Profil Saya',
  '/admin-panel': 'Panel Admin',
  '/add-student': 'Tambah Santri',
  '/generate-qr': 'Cetak Kartu Santri & Ujian',
  '/staff-management': 'Data Kepegawaian (TU / HRD)',
  '/staff-assignments': 'Penugasan Staf',
  '/staff-list': 'Direktori Kontak Staf',
  '/user-management': 'Akun Login & Hak Akses',
  '/backup-restore': 'Backup & Restore',
  '/face-id': 'Laboratorium Face ID V.2',
  '/piket': 'Piket Harian',
  '/piket-weekend': 'PiSAH - Piket Sabtu Ahad',
  '/piket-umum': 'Piket Santri',
  '/staff-attendance': 'Presensi PTK',
  '/staff-attendance-report': 'Rekap Presensi PTK',
  '/student-attendance-report': 'Rekap Presensi Santri',
  '/monitor-tahfidz': 'Monitor Tahfizh',
  '/bank-soal': 'SiPelta - Ujian Tahfizh',
  '/bank-soal-guide': 'SiPelta - Panduan Ujian',
  '/bank-soal-guide/hp': 'SiPelta - Panduan Ujian HP',
  '/bank-soal-tajwid': 'SiPelta - Bank Soal Tajwid',
  '/jadwal-ujian-tahfidz': 'SiPelta - Jadwal Ujian',
  '/panduan-ujian-kelas-7': 'Bank Soal Ujian Tajwid',
  '/standar-penilaian': 'Standar Penilaian',
  '/hasil-ujian': 'SiPelta - Hasil Ujian',
  '/arsip-ujian': 'SiPelta - Arsip Ujian',
  '/certificates': 'Sertifikat Tahfizh',
  '/halaqah': 'Manajemen Halaqah',
  '/student-database': 'Master Data Santri',
  '/pedoman': 'Pedoman Santri',
  '/asrama-management': 'Manajemen Asrama',
  '/laporan-musyrif': 'Laporan Koordinator Musyrif',
  '/musyrif': 'Laporan Koordinator Musyrif',
  '/laporan-koordinator-musyrif': 'Laporan Koordinator Musyrif',
  '/staff-dialog': 'Komunikasi Kita',
  '/kegiatan-panitia': 'Panitia Kegiatan',
  '/kegiatan-panitia/papan-tulis': 'Papan Tulis Rapat',
  '/live-stream': 'Live Streaming',
  '/tugas-liburan': 'Pantau Giat Santri',
  '/info-pondok': 'Info Pondok',
  '/info-staff': 'Info Staff',
  '/guru-cleanup-tool': 'Audit & Sanitasi Data',
  '/name-matching': 'Name Matching',
  '/bulk-add-members': 'Bulk Add Members',
  '/spmb-management': 'Manajemen SPMB',
  '/asrama-transfer': 'Asrama Transfer',
  '/pemesanan-buku': 'Pemesanan Buku Diniyah',
  '/sync-tahfidz': 'Sync Tahfizh',
  '/ortu-dashboard': 'Pantau Giat Santri',
  '/ortu-account-manager': 'Akun Wali Santri',
  '/migration': 'Migrasi Data',
  '/kajian': 'Kajian & Dakwah',
  '/radio-dakwah': 'Radio Dakwah',
  '/jadwal-piket': 'Piket Guru',
  '/broadcast-wa': 'Broadcast WA',
  '/tahfidz-target-report': 'Laporan Target Tahfizh',
  '/kelola-kelas': 'Kelola Kelas',
  '/giat-lapor': 'Giat Lapor Kegiatan',
  '/rab': 'Rencana Anggaran (RAB)',
  '/rab-realization': 'Realisasi Anggaran',
  '/memos': 'Surat Memo Internal',
  '/nota-pembayaran': 'Nota Pembayaran',
};

const TopHeader: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toggleSidebar } = useSidebar();
  const { displayName, currentUser, role, institution, position } = useAuth();
  const { toast } = useToast();

  const title = pageTitles[location.pathname] ?? 'iCentre Smart';
  const canGoBack = location.pathname !== '/home' && location.pathname !== '/dashboard';

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast({ title: 'Logout berhasil', duration: 2000 });
      navigate('/login');
    } catch {
      toast({ title: 'Logout gagal', variant: 'destructive' });
    }
  };

  const getInitials = () => {
    const name = displayName || currentUser?.displayName || currentUser?.email || '';
    const parts = name.split(' ');
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return name.substring(0, 2).toUpperCase();
  };

  const getRoleBadge = () => {
    const displayTitle = position || role;
    const titleLower = (displayTitle || '').toLowerCase();

    if (titleLower.includes('super_admin') || titleLower.includes('super admin')) {
      return { label: 'Super Admin', color: 'bg-gradient-to-br from-amber-500 to-orange-500' };
    }
    if (titleLower.includes('admin')) {
      return { label: 'Admin', color: 'bg-gradient-to-br from-emerald-500 to-teal-500' };
    }
    if (titleLower.includes('kepala_sekolah') || titleLower.includes('kepala sekolah')) {
      return { label: 'Kepala Sekolah', color: 'bg-gradient-to-br from-purple-500 to-violet-600' };
    }
    if (titleLower.includes('kesiswaan')) {
      return { label: 'Kesiswaan', color: 'bg-gradient-to-br from-violet-500 to-fuchsia-600' };
    }
    if (titleLower.includes('kurikulum')) {
      return { label: 'Kurikulum', color: 'bg-gradient-to-br from-sky-500 to-blue-600' };
    }
    if (titleLower.includes('keuangan')) {
      return { label: 'Keuangan', color: 'bg-gradient-to-br from-amber-500 to-yellow-600' };
    }
    if (titleLower.includes('wali_kelas') || titleLower.includes('wali kelas')) {
      return { label: 'Wali Kelas', color: 'bg-gradient-to-br from-emerald-600 to-teal-700' };
    }
    if (titleLower.includes('guru_tahfidz') || titleLower.includes('guru tahfizh') || titleLower.includes('guru tahfidz')) {
      return { label: 'Guru Tahfizh', color: 'bg-gradient-to-br from-teal-500 to-emerald-600' };
    }
    if (titleLower.includes('guru')) {
      return { label: 'Guru', color: 'bg-gradient-to-br from-blue-500 to-indigo-500' };
    }
    if (titleLower.includes('musyrif')) {
      return { label: 'Musyrif', color: 'bg-gradient-to-br from-pink-500 to-rose-600' };
    }
    if (titleLower.includes('tu') || titleLower.includes('tata usaha')) {
      return { label: 'TU', color: 'bg-gradient-to-br from-slate-500 to-slate-600' };
    }
    if (titleLower.includes('petugas_monitor') || titleLower.includes('petugas monitor')) {
      return { label: 'Petugas Monitor', color: 'bg-gradient-to-br from-orange-500 to-amber-600' };
    }
    if (titleLower.includes('pengurus_yayasan') || titleLower.includes('pengurus yayasan') || titleLower === 'yayasan') {
      return { label: 'Pengurus Yayasan', color: 'bg-gradient-to-br from-indigo-500 to-violet-600' };
    }
    if (titleLower.includes('ortu') || titleLower.includes('wali santri') || titleLower.includes('wali_santri')) {
      return { label: 'Wali Santri', color: 'bg-gradient-to-br from-emerald-600 to-teal-700' };
    }

    return { 
      label: displayTitle === 'user' ? 'Staf' : (displayTitle || 'User'), 
      color: 'bg-gradient-to-br from-slate-400 to-slate-500' 
    };
  };

  const roleBadge = getRoleBadge();

  return (
    <header className="sticky top-0 z-40 shrink-0 flex flex-col border-b border-black/[0.04] dark:border-white/[0.06] bg-white/80 dark:bg-[#0f1117]/80 backdrop-blur-xl box-border">
      <div className="flex h-14 items-center gap-3 px-3.5 md:px-4 box-border">
        {/* Left: Buka drawer navigasi (mobile) */}
        <button
          type="button"
          onClick={() => toggleSidebar()}
          aria-label="Buka menu navigasi"
          className="h-8 w-8 flex flex-shrink-0 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors duration-150 lg:hidden"
        >
          <Menu className="h-4 w-4 text-gray-600 dark:text-gray-300 shrink-0" />
        </button>
        {/* Left: Back for mobile if canGoBack */}
        {canGoBack && (
          <button
            onClick={() => navigate(-1)}
            className="h-8 w-8 flex shrink-0 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-white/[0.06] transition-colors duration-150 lg:hidden"
          >
            <ChevronLeft className="h-4 w-4 text-gray-400 shrink-0" />
          </button>
        )}

        {/* Center: Page Title */}
        <div className="flex-1 min-w-0">
          <h1 className="text-[14px] font-semibold text-gray-800 dark:text-gray-100 truncate whitespace-nowrap">
            {title}
          </h1>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          <div className="hidden lg:block">
            <LembagaSelector variant="compact" />
          </div>

          <ThemeToggle className="h-8 w-8 flex shrink-0 items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-white/[0.06] text-gray-400 transition-colors duration-150" />
          <div className="hidden lg:flex">
            <RefreshButton />
          </div>
          <NotificationBell
            className="h-8 w-8 rounded-lg hover:bg-gray-100 dark:hover:bg-white/[0.06] shrink-0 transition-colors duration-150"
            iconClassName="h-3.5 w-3.5 text-gray-400 shrink-0"
          />
          {/* Vertical divider */}
          <div className="h-6 w-px shrink-0 bg-black/[0.06] dark:bg-white/[0.08] mx-1 hidden sm:block" />

          {/* Profile Widget */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            {/* Avatar with gradient ring */}
            <button
              onClick={() => navigate('/profile')}
              className="relative flex-shrink-0 transition-transform"
              title="Profil Saya"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 p-[2px] shadow-lg shadow-emerald-500/15 group-hover:shadow-emerald-500/30 transition-all duration-150">
                <div className="w-full h-full rounded-full bg-white dark:bg-[#0f1117] flex items-center justify-center">
                  <span className="text-transparent bg-clip-text bg-gradient-to-br from-emerald-500 to-teal-600 text-[10px] sm:text-[11px] font-black">
                    {getInitials()}
                  </span>
                </div>
              </div>
              {/* Online indicator */}
              <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 bg-emerald-500 rounded-full border-2 border-white dark:border-[#0f1117]" />
            </button>

            {/* User Info (Hidden on mobile & tablet) */}
            <div className="hidden lg:flex flex-col min-w-0 text-left">
              <p className="text-[12.5px] font-semibold text-gray-900 dark:text-white truncate leading-tight">
                {displayName || currentUser?.displayName || 'Pengguna'}
              </p>
              <div className="flex items-center gap-1 mt-0.5 min-w-0">
                <span className={cn(
                  "text-[8.5px] font-bold text-white px-1.5 py-0.5 rounded-md uppercase tracking-wider leading-none shrink-0",
                  roleBadge.color
                )}>
                  {roleBadge.label}
                </span>
                {institution && (
                  <span className="text-[9.5px] text-gray-600 dark:text-gray-400 truncate max-w-[70px] whitespace-nowrap">
                    {institution}
                  </span>
                )}
              </div>
            </div>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="p-1.5 sm:px-2.5 sm:py-1.5 shrink-0 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/30 text-red-700 dark:text-red-400 rounded-xl flex items-center gap-1.5 transition-colors duration-150 border border-red-200/50 dark:border-red-900/30 shadow-sm"
              title="Logout"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="text-[10.5px] font-bold hidden sm:inline whitespace-nowrap">Keluar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile/tablet utility row: lembaga + Refresh tetap terlihat */}
      <div className="flex lg:hidden items-center justify-between gap-2 border-t border-black/[0.04] dark:border-white/[0.06] px-3.5 pb-2 pt-1.5">
        <LembagaSelector variant="compact" />
        <RefreshButton />
      </div>
    </header>
  );
};

const SidebarLayout: React.FC = () => {
  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden box-border">
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="flex flex-col bg-gray-50/50 dark:bg-[#0a0c10] min-w-0 w-full overflow-x-hidden [--app-header-h:104px] lg:[--app-header-h:57px]">
          <TopHeader />
          <main className="flex-1 p-3.5 md:p-5 min-w-0 w-full overflow-x-hidden box-border">
            <div className="w-full min-w-0 max-w-full overflow-x-hidden">
              <Outlet />
            </div>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
};

export default SidebarLayout;
