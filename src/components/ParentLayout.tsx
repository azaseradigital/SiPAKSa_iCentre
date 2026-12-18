import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { Home, MessageCircle, Menu, User, LogOut, BookOpen, BookOpenCheck, Calendar, Tv, Radio, Heart, Landmark, HelpCircle, X, ExternalLink, CreditCard } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { signOut } from 'firebase/auth';
import { auth } from '@/firebase-config';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import NotificationBell from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';
import { RefreshButton } from './layout/RefreshButton';
import { subscribeToConversations } from '@/services/staffChatService';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from '@/components/ui/dialog';

const ParentLayout: React.FC = () => {
  const { currentUser, displayName } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const location = useLocation();
  const [totalUnread, setTotalUnread] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Subscribe to chat notifications for parents
  useEffect(() => {
    if (!currentUser) {
      setTotalUnread(0);
      return;
    }
    const unsubscribe = subscribeToConversations(currentUser.uid, (data) => {
      let count = 0;
      data.forEach(conv => {
        if (conv.id !== 'group_general' && conv.id !== 'announcement_channel') {
          count += conv.unreadCount?.[currentUser.uid] || 0;
        }
      });
      setTotalUnread(count);
    });
    return () => unsubscribe();
  }, [currentUser]);

  const handleLogout = async () => {
    const confirmed = await confirm({
      title: 'Keluar dari aplikasi?',
      description: 'Anda akan keluar dari sesi akun ini.',
      confirmLabel: 'Keluar',
      tone: 'danger',
    });
    if (confirmed) {
      try {
        await signOut(auth);
        toast({ title: 'Logout berhasil', description: 'Sampai jumpa kembali!', variant: 'success' });
        navigate('/login');
      } catch {
        toast({ title: 'Logout gagal', variant: 'destructive' });
      }
    }
  };

  const navItems = [
    { path: '/ortu-dashboard', icon: Home, label: 'Beranda' },
    { path: '/profile', icon: User, label: 'Profil Saya' },
  ];

  const menuItems = [
    { path: '/ortu-dashboard?tab=presensi', icon: Calendar, label: 'Laporan Presensi Santri', desc: 'Rekapitulasi kehadiran & kalender ananda' },
    { path: 'https://app.hijrah-attauhid.or.id', icon: CreditCard, label: 'Pembayaran Biaya Pendidikan', desc: 'Bayar biaya pendidikan secara online', isExternal: true },
    { path: '/ppak', icon: BookOpen, label: 'PPAK - IC Attauhid', desc: 'Pembinaan Al-Qur\'an Keluarga' },
    { path: '/materi-tahsin', icon: BookOpenCheck, label: 'Zadut Tilawah (Tahsin)', desc: 'Materi tilawah & tahsin bacaan Al-Qur\'an' },
    { path: '/tata-tertib-halaqah', icon: BookOpen, label: 'Tata Tertib Halaqah', desc: 'Aturan majelis Al-Qur\'an' },
    { path: '/pedoman', icon: BookOpen, label: 'Pedoman Santri', desc: 'Aturan & tata tertib pondok' },
    { path: '/curriculum', icon: BookOpen, label: 'Kurikulum', desc: 'Target & rekap hafalan' },
    { path: '/kalender', icon: Calendar, label: 'Kalender Akademik', desc: 'Agenda kegiatan pondok' },
    { path: '/live-stream', icon: Tv, label: 'Live Pondok', desc: 'Streaming kegiatan pondok' },
    { path: '/kajian', icon: Radio, label: 'Kajian & Dakwah', desc: 'Kumpulan kajian syar\'i' },
    { path: '/radio-dakwah', icon: Radio, label: 'Radio Dakwah', desc: 'Streaming radio at-tauhid' },
    { path: 'https://basri-infaq.web.app/', icon: Heart, label: 'BASRi', desc: 'Layanan infaq & shodaqoh', isExternal: true },
    { path: 'https://masjid-icattauhid.web.app/', icon: Landmark, label: 'Masjid IC', desc: 'Layanan masjid & jamaah', isExternal: true },
  ];

  const handleMenuClick = (item: typeof menuItems[0]) => {
    setIsMenuOpen(false);
    if (item.isExternal) {
      window.open(item.path, '_blank', 'noopener,noreferrer');
    } else {
      navigate(item.path);
    }
  };

  const isPathActive = (path: string) => {
    return location.pathname === path;
  };

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-hidden flex flex-col bg-background">
      {/* ─── TOP HEADER ─── */}
      <header className="sticky top-0 z-40 w-full border-b border-border bg-card/95 backdrop-blur-md px-3 py-2.5 shadow-sm sm:px-4">
        <div className="flex items-center justify-between gap-2 w-full mx-auto max-w-6xl">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <img src="/logo-ict.png" alt="Logo ICT" className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded-lg shrink-0" onError={(e) => (e.target as HTMLElement).style.display = 'none'} />
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-xs sm:text-sm text-foreground tracking-tight leading-none truncate">iCentre Smart</span>
              <span className="text-[11px] text-muted-foreground font-normal mt-0.5 truncate">Wali Santri</span>
            </div>
          </div>

          {/* DESKTOP NAVIGATION LINKS (Hidden on mobile) */}
          <div className="hidden md:flex items-center gap-1 bg-muted/50 p-1 rounded-xl border border-border">
            <Link
              to="/ortu-dashboard"
              className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors ${
                isPathActive('/ortu-dashboard') && !location.search.includes('tab=presensi')
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              <span>Beranda</span>
            </Link>

            <Link
              to="/ortu-dashboard?tab=presensi"
              className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors ${
                location.search.includes('tab=presensi')
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Presensi</span>
            </Link>

            <Link
              to="/staff-dialog"
              className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors relative ${
                isPathActive('/staff-dialog')
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>Tanya Guru</span>
              {totalUnread > 0 && (
                <span className="absolute -top-1 -right-1 bg-destructive text-white font-semibold text-[10px] h-4 min-w-[16px] px-1 rounded-full flex items-center justify-center">
                  {totalUnread}
                </span>
              )}
            </Link>

            <button
              onClick={() => setIsMenuOpen(true)}
              className="flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-card/60 transition-colors"
            >
              <Menu className="h-3.5 w-3.5" />
              <span>Layanan</span>
            </button>

            <Link
              to="/ortu-profile"
              className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors ${
                isPathActive('/ortu-profile')
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>Profil</span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle className="h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground transition-colors shrink-0" />
            <NotificationBell className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl border border-border bg-card hover:bg-muted transition-colors text-muted-foreground shrink-0" iconClassName="h-4 sm:h-4.5 w-4 sm:w-4.5" />
            <RefreshButton className="sm:h-9" />

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 text-[11px] sm:text-xs font-medium text-destructive dark:text-red-300 bg-card hover:bg-destructive/5 rounded-xl border border-border hover:border-destructive/30 transition-colors shrink-0"
              title="Keluar dari Aplikasi"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* ─── MAIN CONTENT CONTAINER ─── */}
      <main className="flex-1 pb-24 px-4 pt-5 w-full mx-auto max-w-6xl overflow-x-hidden">
        <Outlet />
      </main>

      {/* ─── MOBILE BOTTOM NAVIGATION ─── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-md border-t border-border shadow-lg px-4 py-2 pb-safe">
        <div className="flex justify-around items-center w-full max-w-lg mx-auto">
          {/* Tab 1: Beranda */}
          <Link
            to="/ortu-dashboard"
            className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-colors ${
              isPathActive('/ortu-dashboard') ? 'text-emerald-800 dark:text-primary font-medium' : 'text-muted-foreground'
            }`}
          >
            <Home className="h-5 w-5" />
            <span className="text-[11px] mt-1 font-medium">Beranda</span>
          </Link>

          {/* Tab 2: Tanya Guru (Chat) */}
          <Link
            to="/staff-dialog"
            className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-colors relative ${
              isPathActive('/staff-dialog') ? 'text-emerald-800 dark:text-primary font-medium' : 'text-muted-foreground'
            }`}
          >
            <MessageCircle className="h-5 w-5" />
            {totalUnread > 0 && (
              <span className="absolute top-1 right-2.5 bg-destructive text-white font-semibold text-[10px] h-4 min-w-[16px] px-1 rounded-full flex items-center justify-center">
                {totalUnread}
              </span>
            )}
            <span className="text-[11px] mt-1 font-medium">Tanya Guru</span>
          </Link>

          {/* Tab 3: Layanan (Modal Menu) */}
          <button
            onClick={() => setIsMenuOpen(true)}
            className="flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-colors text-muted-foreground"
          >
            <Menu className="h-5 w-5" />
            <span className="text-[11px] mt-1 font-medium">Menu lainnya</span>
          </button>

          {/* Tab 4: Profil */}
          <Link
            to="/ortu-profile"
            className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-colors ${
              isPathActive('/ortu-profile') ? 'text-emerald-800 dark:text-primary font-medium' : 'text-muted-foreground'
            }`}
          >
            <User className="h-5 w-5" />
            <span className="text-[11px] mt-1 font-medium">Profil</span>
          </Link>
        </div>
      </nav>

      {/* ─── POPUP MENU DIALOG FOR INFO PONDOK ─── */}
      <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <DialogContent className="rounded-2xl border border-border shadow-xl p-5 bg-card max-w-sm w-[90%] overflow-hidden">
          <DialogHeader className="flex flex-row items-center justify-between pb-3 border-b border-border">
            <DialogTitle className="text-sm font-semibold text-foreground tracking-tight">
              Menu Lainnya
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-2 max-h-[55vh] overflow-y-auto pr-1 py-3 scrollbar-none">
            {menuItems.map((item, index) => {
              const Icon = item.icon;
              return (
                <button
                  key={index}
                  onClick={() => handleMenuClick(item)}
                  className="group flex items-center gap-3 p-3 rounded-xl bg-card hover:bg-muted/60 text-left transition-colors border border-border"
                >
                  <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary border border-primary/15 flex items-center justify-center flex-shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground flex items-center gap-1">
                      {item.label}
                      {item.isExternal && <ExternalLink className="h-3 w-3 text-muted-foreground" />}
                    </p>
                    <p className="text-[11px] text-muted-foreground font-normal truncate mt-0.5">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 flex justify-center">
            <DialogClose asChild>
              <button className="h-9 px-5 border border-border bg-card hover:bg-muted text-foreground text-xs font-medium rounded-xl transition-colors">
                Tutup
              </button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ParentLayout;
