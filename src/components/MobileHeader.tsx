import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronLeft, User, LogOut, RotateCw, MessageCircle } from 'lucide-react';
import NotificationBell from './NotificationBell';
import { useAuth } from '@/contexts/AuthContext';
import { auth } from '@/firebase-config';
import { signOut } from 'firebase/auth';
import { useToast } from '@/components/ui/use-toast';
import { hardRefresh } from '@/utils/refreshHelper';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/pelanggaran': 'Pelanggaran',
  '/muroqobah': 'Muroqobah',
  '/absen': 'Absensi',
  '/students': 'Daftar Santri',
  '/profile': 'Profil Saya',
  '/admin-panel': 'Panel Admin',
  '/add-student': 'Tambah Santri',
  '/generate-qr': 'Generate QR',
  '/staff-management': 'Data Kepegawaian (TU / HRD)',
  '/staff-assignments': 'Penugasan Staf',
  '/staff-list': 'Direktori Kontak Staf',
  '/user-management': 'Akun Login & Hak Akses',
  '/backup-restore': 'Backup & Restore',
  '/face-id': 'Laboratorium Face ID V.2',
};

const MobileHeader: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const title = pageTitles[location.pathname] ?? 'SiPAKSa';
  const canGoBack = location.pathname !== '/home' && location.pathname !== '/dashboard';

  // Sembunyikan header default untuk halaman dengan custom header
  if (location.pathname === '/staff-attendance' || location.pathname === '/user-management' || location.pathname === '/piket-weekend') {
    return null;
  }

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast({ title: 'Logout berhasil', duration: 2000 });
      navigate('/');
    } catch {
      toast({ title: 'Logout gagal', variant: 'destructive' });
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    toast({
      title: "Memperbarui aplikasi...",
      description: "Membersihkan cache dan mengunduh data terbaru.",
      duration: 3000,
    });
    setTimeout(async () => {
      await hardRefresh();
    }, 800);
  };

  return (
    <header
      className="sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="flex items-center h-14 px-3 gap-2">
        {/* Back or Logo */}
        {canGoBack ? (
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 active:bg-gray-200 transition-colors flex-shrink-0"
          >
            <ChevronLeft size={22} className="text-gray-700" />
          </button>
        ) : (
          <div className="w-9 h-9 flex items-center justify-center flex-shrink-0">
            <img src="/sipaksa.png" alt="SiPAKSa" className="h-8 w-8 object-contain" />
          </div>
        )}

        {/* Title */}
        <h1 className="flex-1 text-base font-bold text-gray-800 truncate">{title}</h1>

        {/* Right Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {/* Refresh Button */}
          <button 
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 active:bg-gray-200 transition-colors disabled:opacity-50"
            title="Refresh Aplikasi"
          >
            <RotateCw 
              size={18} 
              className={`text-gray-600 ${isRefreshing ? 'animate-spin text-emerald-600' : ''}`} 
            />
          </button>

          {/* Chat Button */}
          <button 
            onClick={() => navigate('/staff-dialog')}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-gray-100 active:bg-gray-200 transition-colors"
          >
            <MessageCircle size={20} className="text-gray-600" />
          </button>

          <NotificationBell
            className="w-9 h-9 rounded-full hover:bg-gray-100 active:bg-gray-200"
            iconClassName="h-5 w-5 text-gray-600"
          />

          {/* Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-9 h-9 flex items-center justify-center rounded-full bg-emerald-100 hover:bg-emerald-200 active:bg-emerald-300 transition-colors">
                <User size={18} className="text-emerald-700" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-sm font-semibold">
                {currentUser?.email?.endsWith('@ortu.icentre.id') 
                  ? currentUser.email.split('@')[0] 
                  : (currentUser?.displayName || currentUser?.email)}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/profile')}>
                <User className="mr-2 h-4 w-4" /> Edit Profil
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                <LogOut className="mr-2 h-4 w-4" /> Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
};

export default MobileHeader;
