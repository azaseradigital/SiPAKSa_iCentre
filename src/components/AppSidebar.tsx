import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, CircleHelp, ExternalLink, Search, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { hasFinancialAccess, isMenuItemVisible } from '@/lib/menuVisibility';
import { getSpmbAccess, SPMB_ROUTE } from '@/lib/spmbAccess';
import { getSuratInboxAccess, SURAT_INBOX_ROUTE } from '@/lib/suratAccess';

// Re-export agar import lama dari komponen lain (KeuanganRoute) tetap berfungsi.
export { hasFinancialAccess };
import { sidebarMenuGroups, type SidebarMenuItem, type SidebarSubMenuItem } from '@/config/sidebarMenuConfig';
import { useMenuPermissions } from '@/hooks/useMenuPermissions';
import { Input } from '@/components/ui/input';
import { subscribeToConversations } from '@/services/staffChatService';
import { cn } from '@/lib/utils';
import { openExternalLink } from '@/utils/externalHandoff';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

// Group accent colors — satu accent per kategori:
// iconColor: warna ikon (stroke/fill) langsung tanpa box background.
// iconActiveColor: warna ikon saat menu aktif.
// labelAccent: warna strip kiri header kategori.
// activeBg: background tile saat aktif.
// activeText: warna label saat aktif.
// badge: warna badge NEW.
const GROUP_ACCENTS: Record<string, {
  dot: string;
  labelBorder: string;
  activeBg: string;
  activeText: string;
  activeIcon: string;
  badge: string;
  cardIconBg: string;
  cardActiveIconBg: string;
  iconColor: string;
  iconActiveColor: string;
  accentBar: string;
}> = {
  'Utama': {
    dot: '',
    labelBorder: 'border-l-sky-500',
    activeBg: 'bg-sky-50 dark:bg-sky-950/40',
    activeText: 'text-sky-700 dark:text-sky-300',
    activeIcon: 'text-sky-600',
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300',
    cardIconBg: '',
    cardActiveIconBg: '',
    iconColor: 'text-sky-500 dark:text-sky-400',
    iconActiveColor: 'text-sky-600 dark:text-sky-300',
    accentBar: 'bg-sky-500',
  },
  'Akademik & Halaqah': {
    dot: '',
    labelBorder: 'border-l-violet-500',
    activeBg: 'bg-violet-50 dark:bg-violet-950/40',
    activeText: 'text-violet-700 dark:text-violet-300',
    activeIcon: 'text-violet-600',
    badge: 'bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-300',
    cardIconBg: '',
    cardActiveIconBg: '',
    iconColor: 'text-violet-500 dark:text-violet-400',
    iconActiveColor: 'text-violet-600 dark:text-violet-300',
    accentBar: 'bg-violet-500',
  },
  'Piket & Asrama': {
    dot: '',
    labelBorder: 'border-l-amber-500',
    activeBg: 'bg-amber-50 dark:bg-amber-950/40',
    activeText: 'text-amber-700 dark:text-amber-300',
    activeIcon: 'text-amber-600',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300',
    cardIconBg: '',
    cardActiveIconBg: '',
    iconColor: 'text-amber-500 dark:text-amber-400',
    iconActiveColor: 'text-amber-600 dark:text-amber-300',
    accentBar: 'bg-amber-500',
  },
  'Kepengasuhan & Asrama': {
    dot: '',
    labelBorder: 'border-l-amber-500',
    activeBg: 'bg-amber-50 dark:bg-amber-950/40',
    activeText: 'text-amber-700 dark:text-amber-300',
    activeIcon: 'text-amber-600',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300',
    cardIconBg: '',
    cardActiveIconBg: '',
    iconColor: 'text-amber-500 dark:text-amber-400',
    iconActiveColor: 'text-amber-600 dark:text-amber-300',
    accentBar: 'bg-amber-500',
  },
  'Laporan & Keuangan': {
    dot: '',
    labelBorder: 'border-l-emerald-500',
    activeBg: 'bg-emerald-50 dark:bg-emerald-950/40',
    activeText: 'text-emerald-700 dark:text-emerald-300',
    activeIcon: 'text-emerald-600',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300',
    cardIconBg: '',
    cardActiveIconBg: '',
    iconColor: 'text-emerald-500 dark:text-emerald-400',
    iconActiveColor: 'text-emerald-600 dark:text-emerald-300',
    accentBar: 'bg-emerald-500',
  },
  'Kepegawaian': {
    dot: '',
    labelBorder: 'border-l-rose-500',
    activeBg: 'bg-rose-50 dark:bg-rose-950/40',
    activeText: 'text-rose-700 dark:text-rose-300',
    activeIcon: 'text-rose-600',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300',
    cardIconBg: '',
    cardActiveIconBg: '',
    iconColor: 'text-rose-500 dark:text-rose-400',
    iconActiveColor: 'text-rose-600 dark:text-rose-300',
    accentBar: 'bg-rose-500',
  },
  'Layanan Wali Santri': {
    dot: '',
    labelBorder: 'border-l-teal-500',
    activeBg: 'bg-teal-50 dark:bg-teal-950/40',
    activeText: 'text-teal-700 dark:text-teal-300',
    activeIcon: 'text-teal-600',
    badge: 'bg-teal-100 text-teal-700 dark:bg-teal-900/60 dark:text-teal-300',
    cardIconBg: '',
    cardActiveIconBg: '',
    iconColor: 'text-teal-500 dark:text-teal-400',
    iconActiveColor: 'text-teal-600 dark:text-teal-300',
    accentBar: 'bg-teal-500',
  },
  'Pusat Admin': {
    dot: '',
    labelBorder: 'border-l-slate-500',
    activeBg: 'bg-slate-100 dark:bg-slate-800/60',
    activeText: 'text-slate-700 dark:text-slate-200',
    activeIcon: 'text-slate-700',
    badge: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
    cardIconBg: '',
    cardActiveIconBg: '',
    iconColor: 'text-slate-600 dark:text-slate-400',
    iconActiveColor: 'text-slate-700 dark:text-slate-200',
    accentBar: 'bg-slate-500',
  },
};

const DEFAULT_ACCENT = {
  dot: '',
  labelBorder: 'border-l-slate-400',
  activeBg: 'bg-slate-100 dark:bg-slate-800/60',
  activeText: 'text-slate-700 dark:text-slate-200',
  activeIcon: 'text-slate-700',
  badge: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  cardIconBg: '',
  cardActiveIconBg: '',
  iconColor: 'text-slate-500 dark:text-slate-400',
  iconActiveColor: 'text-slate-700 dark:text-slate-200',
  accentBar: 'bg-slate-400',
};

// Palet warna ikon yang beragam per item agar tidak monoton/seragam dalam satu kategori
const ICON_COLOR_PALETTE = [
  'text-blue-500 dark:text-blue-400',
  'text-emerald-500 dark:text-emerald-400',
  'text-amber-500 dark:text-amber-400',
  'text-violet-500 dark:text-violet-400',
  'text-rose-500 dark:text-rose-400',
  'text-cyan-500 dark:text-cyan-400',
  'text-orange-500 dark:text-orange-400',
  'text-teal-500 dark:text-teal-400',
  'text-indigo-500 dark:text-indigo-400',
  'text-pink-500 dark:text-pink-400',
] as const;

const ROUTE_ICON_COLORS: Record<string, string> = {
  '/home': 'text-blue-500 dark:text-blue-400',
  '/dashboard': 'text-indigo-500 dark:text-indigo-400',
  '/ortu-dashboard': 'text-indigo-500 dark:text-indigo-400',
  '/ai-chatbot': 'text-cyan-500 dark:text-cyan-400',
  '/profile': 'text-emerald-500 dark:text-emerald-400',
  '/kalender': 'text-amber-500 dark:text-amber-400',
  '/redaksi-pengumuman': 'text-rose-500 dark:text-rose-400',
  '/absen': 'text-emerald-500 dark:text-emerald-400',
  '/student-attendance-report': 'text-blue-500 dark:text-blue-400',
  '/kas-santri': 'text-amber-500 dark:text-amber-400',
  '/nfc-registrasi': 'text-violet-500 dark:text-violet-400',
  '/jadwal-pelajaran': 'text-orange-500 dark:text-orange-400',
  '/subject-management': 'text-teal-500 dark:text-teal-400',
  '/halaqah-saya': 'text-emerald-600 dark:text-emerald-400',
  '/curriculum': 'text-indigo-500 dark:text-indigo-400',
  '/arabiyyah': 'text-cyan-600 dark:text-cyan-400',
  '/pelanggaran': 'text-red-500 dark:text-red-400',
  '/nota-pembayaran': 'text-emerald-500 dark:text-emerald-400',
  '/voucher-jajan': 'text-orange-500 dark:text-orange-400',
  '/rab': 'text-teal-600 dark:text-teal-400',
  '/rab-realization': 'text-blue-600 dark:text-blue-400',
  '/staff-dialog': 'text-sky-500 dark:text-sky-400',
  '/keaktifan-guru-tahfizh': 'text-amber-500 dark:text-amber-400',
  '/live-stream': 'text-rose-500 dark:text-rose-400',
  '/admin-panel': 'text-slate-600 dark:text-slate-300',
  '/broadcast-wa': 'text-green-500 dark:text-green-400',
  '/spmb-management': 'text-violet-500 dark:text-violet-400',
};

const getItemIconColor = (route: string, index: number): string =>
  ROUTE_ICON_COLORS[route] || ICON_COLOR_PALETTE[index % ICON_COLOR_PALETTE.length];

/** Kunci localStorage untuk state buka/tutup kategori (accordion) sidebar — v2 menerapkan Smart Collapse (hanya grup Utama terbuka di awal). */
const GROUP_COLLAPSE_STORAGE_KEY = 'sidebar:group-collapse-v2';

/** Daftar grup yang SECARA DEFAULT TERBUKA pada first-load / ketika tidak ada preferensi user yang disimpan. */
const GROUPS_DEFAULT_OPEN: ReadonlySet<string> = new Set(['Utama']);


const AppSidebar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, role, displayName, institution, position, roles, positions } = useAuth();
  const { setOpenMobile, isMobile, toggleSidebar, state } = useSidebar();
  const { canAccess, isExplicitlyAllowed, isExplicitlyDenied } = useMenuPermissions();
  const [totalUnread, setTotalUnread] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [openSubMenus, setOpenSubMenus] = useState<Record<string, boolean>>({});

  // State accordion per kategori - dipersist di localStorage agar tetap sama
  // saat refresh maupun berpindah halaman (SPA route tetap di komponen ini).
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(GROUP_COLLAPSE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  const setGroupOpen = (label: string, open: boolean) => {
    setCollapsedGroups((previous) => {
      // `undefined` berarti belum ada preferensi: state tampilannya ditentukan
      // default (grup terbuka/aktif), BUKAN berarti "sudah terbuka".
      // Tanpa cek undefined ini, klik untuk membuka grup default-tutup tidak
      // pernah mengubah state sehingga sidebar terasa mati.
      const previousPref = previous[label];
      if (previousPref !== undefined && previousPref === !open) return previous;
      const next = { ...previous, [label]: !open };
      try {
        window.localStorage.setItem(GROUP_COLLAPSE_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // localStorage bisa tidak tersedia (private mode) - abaikan dengan aman.
      }
      return next;
    });
  };

  // Subscribe to conversations to calculate total unread count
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

  const handleNavigation = (item: SidebarMenuItem | SidebarSubMenuItem) => {
    if (item.isExternal) {
      void openExternalLink(item.route, currentUser);
    } else {
      navigate(item.route);
    }
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  // Logika visibilitas dipusatkan di src/lib/menuVisibility.ts agar dapat
  // dipakai ulang oleh pratinjau "sebagai Role" di Admin Panel (MenuAccessManager).
  const isItemVisible = (item: SidebarMenuItem | SidebarSubMenuItem): boolean =>
    isMenuItemVisible(
      item,
      {
        role,
        position,
        roles,
        positions,
        institution,
        email: currentUser?.email,
        displayName: displayName || currentUser?.displayName,
        uid: currentUser?.uid,
      },
      canAccess,
      isExplicitlyAllowed,
      isExplicitlyDenied
    );

  const isActive = (route: string) => {
    if (route.startsWith('http') || route.startsWith('/alquran') || route.includes('.html')) return false;
    return location.pathname === route || location.pathname.startsWith(route + '/');
  };


  // Buka otomatis kategori yang mengandung menu aktif HANYA saat route berubah,
  // sehingga user tetap bebas menutup kategori secara manual di halaman yang sama.
  const lastActivePathnameRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastActivePathnameRef.current === location.pathname) return;
    lastActivePathnameRef.current = location.pathname;

    const activeGroup = sidebarMenuGroups.find((group) =>
      group.items.some(
        (item) =>
          isActive(item.route) ||
          Boolean(item.subItems?.some((subItem) => isActive(subItem.route))),
      ),
    );
    if (activeGroup && collapsedGroups[activeGroup.label]) {
      setGroupOpen(activeGroup.label, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, collapsedGroups]);
  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-background box-border">
      <SidebarHeader className="shrink-0 border-b border-sidebar-border px-3.5 py-3 md:px-4 md:py-3.5">
        <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
          <div
            onClick={() => navigate('/home')}
            className="flex min-w-0 cursor-pointer items-center gap-3 shrink-0"
            title="Beranda SiPAKSa"
          >
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 shadow-lg shadow-emerald-500/20">
              <img
                src="/sipaksa.png"
                alt="Logo SiPAKSa"
                className="h-6 w-6 object-contain drop-shadow-sm"
                onError={(event) => {
                  (event.target as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-tr from-white/20 to-transparent" />
            </div>
            <div className="flex min-w-0 flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
              <span className="text-[15px] font-extrabold leading-tight tracking-tight text-gray-900 dark:text-white">
                iCentre
              </span>
              <span className="text-[11px] font-medium leading-tight text-gray-600 dark:text-gray-400">
                IC At-Tauhid Babel
              </span>
            </div>
          </div>

          {/* Close untuk mobile drawer */}
          <button
            type="button"
            onClick={() => setOpenMobile(false)}
            aria-label="Tutup menu"
            className="ms-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent md:hidden"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Toggle collapse/expand untuk DESKTOP — sekarang didalam header, TIDAK floating absolute di luar sidebar (anti overlap) */}
          <button
            type="button"
            onClick={toggleSidebar}
            title={state === 'collapsed' ? 'Perluas Sidebar' : 'Perkecil Sidebar'}
            aria-label={state === 'collapsed' ? 'Perluas Sidebar' : 'Perkecil Sidebar'}
            className="ms-auto hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sidebar-border text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-primary md:flex"
          >
            <ChevronLeft className={cn('h-4 w-4 transition-transform duration-200', state === 'collapsed' && 'rotate-180')} />
          </button>
        </div>

        <div className="relative mt-3.5 shrink-0 group-data-[collapsible=icon]:hidden">
          <Search className="absolute left-3 top-2.5 h-4 w-4 shrink-0 text-gray-600 dark:text-gray-400" />
          <Input
            placeholder="Cari menu..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="h-9 w-full rounded-lg border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs focus-visible:border-emerald-500 focus-visible:ring-emerald-500/25 dark:border-white/[0.04] dark:bg-white/[0.02] box-border"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Bersihkan pencarian"
              className="absolute right-3 top-2.5 h-4 w-4 shrink-0 text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-400"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-3 py-4 [overscroll-behavior:contain] group-data-[collapsible=icon]:[scrollbar-gutter:auto] box-border">
        {sidebarMenuGroups.map((group, groupIdx) => {
          const mappedItems = group.items.map((item) => {
            if (role === 'ortu' && item.route === '/dashboard') {
              return { ...item, label: 'Dashboard', route: '/ortu-dashboard' };
            }

            const userRole = (role || '').toLowerCase();
            const userPosition = (position || '').toLowerCase();
            const userRoles = (roles || []).map((value) => value.toLowerCase());
            const userPositions = (positions || []).map((value) => value.toLowerCase());
            const isKepsekLocal =
              userRole === 'kepala_sekolah' ||
              userRole === 'kepala sekolah' ||
              userRole === 'kepsek' ||
              userPosition === 'kepala sekolah' ||
              userPosition === 'kepala_sekolah' ||
              userPositions.includes('kepala sekolah') ||
              userPositions.includes('kepala_sekolah') ||
              userRoles.includes('kepala_sekolah') ||
              userRoles.includes('kepala sekolah');

            if (isKepsekLocal && item.route === '/generate-qr-santri') {
              return { ...item, label: 'Download Kartu' };
            }

            // Label SPMB menyesuaikan peran (Manajemen / Penilaian / Pemantauan SPMB).
            if (item.route === SPMB_ROUTE) {
              return { ...item, label: getSpmbAccess({ role, position, roles, positions }).label };
            }

            // Label arsip surat menyesuaikan peran: panitia melihat "Arsip Surat Resmi",
            // Yayasan/Kepsek melihat "Surat untuk Yayasan" (sumber: src/lib/suratAccess.ts).
            if (item.route === SURAT_INBOX_ROUTE) {
              return { ...item, label: getSuratInboxAccess({ role, position, roles, positions }).label };
            }
            const adaptiveSub = item.subItems?.some(sub => sub.route === SPMB_ROUTE)
              ? { ...item, subItems: item.subItems.map(sub => sub.route === SPMB_ROUTE
                    ? { ...sub, label: getSpmbAccess({ role, position, roles, positions }).label }
                    : sub) }
              : null;
            if (adaptiveSub) return adaptiveSub;

            return item;
          });

          const visibleItems = mappedItems.filter((item) => {
            if (role === 'ortu' && item.label === 'Pantau Giat Santri') return false;
            if (!isItemVisible(item)) return false;

            if (searchQuery.trim() === '') return true;
            const query = searchQuery.toLowerCase();
            const titleMatch = item.label.toLowerCase().includes(query);
            const subMatch = item.subItems?.some(
              (subItem) => isItemVisible(subItem) && subItem.label.toLowerCase().includes(query),
            );
            return titleMatch || subMatch;
          });

          if (visibleItems.length === 0) return null;

          const accent = GROUP_ACCENTS[group.label] || DEFAULT_ACCENT;
          const isSearching = searchQuery.trim() !== '';
          // 🧠 Smart Collapse logic (Opsi 1):
          const groupHasActiveRoute = group.items.some(
            (item) =>
              isActive(item.route) ||
              Boolean(item.subItems?.some((subItem) => isActive(subItem.route))),
          );
          const userCollapsePref = collapsedGroups[group.label]; // undefined = belum ada pref, true = user tutup, false = user buka
          let shouldOpenByDefault = false;
          if (userCollapsePref === undefined) {
            shouldOpenByDefault = GROUPS_DEFAULT_OPEN.has(group.label) || groupHasActiveRoute;
          } else {
            shouldOpenByDefault = userCollapsePref === false; // userCollapsePref = true berarti "dicollapse/ditutup"
          }
          const isGroupOpen = isSearching || state === 'collapsed' || shouldOpenByDefault;
          // Jarak antar grup: grup pertama mt-0, grup berikutnya mt-4 (sesuai referensi: jarak lega antar kategori)
          const groupSpacingTop = groupIdx === 0 ? 'mt-0' : 'mt-5';

          return (
            <Collapsible
              key={group.label}
              open={isGroupOpen}
              onOpenChange={(open) => setGroupOpen(group.label, open)}
              className={groupSpacingTop}
            >
              <SidebarGroup className="p-0">
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    aria-label={isGroupOpen ? `Tutup kategori ${group.label}` : `Buka kategori ${group.label}`}
                    className="group-data-[collapsible=icon]:hidden flex h-8 shrink-0 w-full select-none items-center gap-2 px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                  >
                    {/* Accent bar kiri berwarna — referensi style */}
                    <span className={cn('w-1 h-5 rounded-full shrink-0', accent.accentBar)} />
                    <span className="text-[13px] font-black text-slate-800 dark:text-slate-100 tracking-wide leading-none truncate">
                      {group.label}
                    </span>
                    <ChevronDown
                      className={cn(
                        'ms-auto h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150',
                        isGroupOpen && 'rotate-180',
                      )}
                    />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="sidebar-group-content overflow-hidden mt-1.5">
                  <SidebarGroupContent className="pb-1">
                    <div className="grid grid-cols-3 gap-x-2 gap-y-3 px-0.5 py-1.5 group-data-[collapsible=icon]:grid-cols-1">
                      {visibleItems.map((item, itemIdx) => {
                        const Icon = item.icon;
                        const hasSubItems = Boolean(item.subItems?.length);
                        const active = isActive(item.route) || (hasSubItems && item.subItems!.some((subItem) => isActive(subItem.route)));
                        const isSubOpen = isSearching ? true : (openSubMenus[item.label] ?? active);
                        const hasUnread = item.route === '/staff-dialog' && totalUnread > 0;
                        const itemIconColor = getItemIconColor(item.route, itemIdx);

                        return (
                          <React.Fragment key={item.route + item.label}>
                            <button
                              type="button"
                              onClick={() => {
                                if (hasSubItems) {
                                  setOpenSubMenus((prev) => ({ ...prev, [item.label]: !isSubOpen }));
                                } else {
                                  handleNavigation(item);
                                }
                              }}
                              title={item.label}
                              className={cn(
                                "group relative flex flex-col items-center justify-start gap-1.5 py-2 px-1 rounded-xl transition-all duration-150 text-center select-none active:scale-95 cursor-pointer box-border",
                                active
                                  ? accent.activeBg
                                  : "hover:bg-slate-100/70 dark:hover:bg-slate-800/50"
                              )}
                            >
                              {/* Icon: Ikon 2D berwarna (SVG), fallback ke Lucide duotone jika tidak ada */}
                              <div className="relative w-11 h-11 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                                {item.iconImage ? (
                                  <img
                                    src={item.iconImage}
                                    alt={item.label}
                                    loading="lazy"
                                    className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.08)]"
                                  />
                                ) : (
                                  <Icon
                                    className={cn(
                                      "w-8 h-8 shrink-0 transition-colors drop-shadow-[0_2px_4px_rgba(0,0,0,0.06)]",
                                      itemIconColor
                                    )}
                                    fill="currentColor"
                                    fillOpacity={0.18}
                                    strokeWidth={1.85}
                                  />
                                )}
                                {hasUnread && (
                                  <span className="absolute -top-0.5 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white leading-none shadow-xs">
                                    {totalUnread}
                                  </span>
                                )}
                                {!hasUnread && item.isNew && (
                                  <span className={cn(
                                    "absolute -top-1 -right-2 px-1 py-0.5 rounded-full text-[7px] font-bold uppercase tracking-wider leading-none group-data-[collapsible=icon]:hidden",
                                    accent.badge
                                  )}>
                                    NEW
                                  </span>
                                )}
                              </div>

                              {/* Label Text: Penuh tanpa terpotong */}
                              <span className={cn(
                                "text-[11px] leading-[1.3] text-center w-full break-words group-data-[collapsible=icon]:hidden transition-colors",
                                active
                                  ? cn(accent.activeText, "font-semibold")
                                  : "text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white font-medium"
                              )}>
                                {item.label}
                                {hasSubItems && (
                                  <ChevronDown className={cn("inline-block ml-0.5 w-3 h-3 opacity-60 transition-transform duration-150", isSubOpen && "rotate-180")} />
                                )}
                                {item.isExternal && !hasSubItems && (
                                  <ExternalLink className="inline-block ml-0.5 w-2.5 h-2.5 opacity-50" />
                                )}
                              </span>
                            </button>

                            {/* Expanded Sub-items Tray (Spanning 3 columns) */}
                            {hasSubItems && isSubOpen && (
                              <div className="col-span-3 bg-slate-50 dark:bg-slate-800/70 rounded-xl p-2 border border-slate-200/80 dark:border-slate-700/80 my-0.5 space-y-1 group-data-[collapsible=icon]:hidden animate-in fade-in-50 duration-150">
                                <div className="flex items-center justify-between px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                  <span>{item.label}</span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenSubMenus((prev) => ({ ...prev, [item.label]: false }));
                                    }}
                                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    title="Tutup Sub-menu"
                                  >
                                    ✕
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 gap-1">
                                  {item.subItems!.map((subItem) => {
                                    if (!isItemVisible(subItem)) return null;
                                    if (isSearching) {
                                      const query = searchQuery.toLowerCase();
                                      const parentMatch = item.label.toLowerCase().includes(query);
                                      const subMatch = subItem.label.toLowerCase().includes(query);
                                      if (!parentMatch && !subMatch) return null;
                                    }
                                    const subActive = isActive(subItem.route);
                                    return (
                                      <button
                                        key={subItem.route}
                                        type="button"
                                        onClick={() => handleNavigation(subItem)}
                                        className={cn(
                                          "flex items-center justify-between px-2.5 py-1.5 rounded-xl text-left text-xs transition-colors",
                                          subActive
                                            ? cn("font-semibold shadow-sm", accent.activeBg, accent.activeText)
                                            : "text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60 dark:hover:text-white"
                                        )}
                                      >
                                        <span className="truncate">{subItem.label}</span>
                                        {subItem.isNew && (
                                          <span className={cn("rounded-full px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider shrink-0", accent.badge)}>
                                            NEW
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
          );
        })}
      </SidebarContent>

      <SidebarFooter className="shrink-0 border-t border-sidebar-border p-3 box-border">
        <button
          type="button"
          onClick={() => handleNavigation({ label: 'Pusat Bantuan', route: '/pedoman', permission: 'all' })}
          className="flex h-10 shrink-0 w-full items-center justify-center gap-2 rounded-xl border border-sidebar-border px-2 text-[12.5px] font-semibold text-muted-foreground transition-colors duration-150 hover:border-primary/40 hover:bg-accent/60 hover:text-primary box-border"
          title="Pusat Bantuan"
        >
          <span className="flex h-4 w-4 shrink-0 items-center justify-center">
            <CircleHelp className="h-4 w-4 shrink-0" />
          </span>
          <span className="group-data-[collapsible=icon]:hidden">Pusat Bantuan</span>
        </button>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;

