import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Settings,
  Users,
  Shield,
  Plus,
  Edit,
  Trash2,
  Save,
  UserPlus,
  Building,
  ClipboardList,
  FileText,
  Lock,
  Unlock,
  CheckCircle,
  XCircle,
  ShieldAlert,
  ChevronUp,
  ChevronDown,
  Image,
  Upload,
  Database,
  BarChart3,
  Book,
  Radio,
  Youtube,
  CreditCard
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { AdminDataService, CategoryData, MenuPermission, SlideData, KajianData, ChannelDakwah } from '@/services/adminDataService';
import MasterDatabaseManager from '@/components/admin/MasterDatabaseManager';
import StatsDashboard from '@/components/admin/StatsDashboard';
import MenuAccessManager from '@/components/admin/MenuAccessManager';
import { ViolationTypeManagement } from '@/components/ViolationTypeManagement';
import { AttendanceSettings } from '@/components/AttendanceSettings';
import { useStudentData } from '@/hooks/useStudentData';
import { ImageCropperModal } from '@/components/ImageCropperModal';
import { CardTemplateManager } from '@/components/admin/CardTemplateManager';
import UserManagementPage from './UserManagementPage';
import MuroqobahSettingsPage from './MuroqobahSettingsPage';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetDescription, SheetClose } from '@/components/ui/sheet';
import { Menu } from 'lucide-react';
import { useConfirm, usePrompt } from '@/components/layout';

const AdminPanelPage = () => {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const prompt = usePrompt();
  const { refetchStudents } = useStudentData();
  const location = useLocation();
  
  // Set initial tab based on query params
  const initialTab = new URLSearchParams(location.search).get('tab') || 'users';
  const [activeTab, setActiveTab] = useState(initialTab);
  
  const [loading, setLoading] = useState(true);

  // State
  const [categoriesList, setCategoriesList] = useState<CategoryData[]>([]);
  const [piketAreasList, setPiketAreasList] = useState<any[]>([]);
  const [menuPermissions, setMenuPermissions] = useState<MenuPermission[]>([]);
  const [slidesList, setSlidesList] = useState<SlideData[]>([]);
  const [kajianList, setKajianList] = useState<KajianData[]>([]);
  const [channelsList, setChannelsList] = useState<ChannelDakwah[]>([]);

  // UI Control State
  const [editingCategory, setEditingCategory] = useState<CategoryData | null>(null);
  const [editingPiketArea, setEditingPiketArea] = useState<any | null>(null);
  const [editingSlide, setEditingSlide] = useState<SlideData | null>(null);
  const [editingKajian, setEditingKajian] = useState<KajianData | null>(null);
  const [kajianPasteText, setKajianPasteText] = useState('');
  const [editingChannel, setEditingChannel] = useState<ChannelDakwah | null>(null);
  const [newIndicator, setNewIndicator] = useState('');
  const [newPiketItem, setNewPiketItem] = useState('');
  const [cropModalData, setCropModalData] = useState<{ isOpen: boolean; imageSrc: string }>({ isOpen: false, imageSrc: '' });

  useEffect(() => {
    // Reset draft paste text whenever kajian dialog is switched/opened/closed
    setKajianPasteText('');
  }, [editingKajian?.id]);

  // Subscriptions
  useEffect(() => {
    setLoading(true);
    
    const unsubCategories = AdminDataService.subscribeToCategories((data) => {
      setCategoriesList(data);
    });

    const unsubSlides = AdminDataService.subscribeToSlides((data) => {
      setSlidesList(data);
    });

    const unsubPerms = AdminDataService.subscribeToMenuPermissions((data) => {
      setMenuPermissions(data);
    });

    const unsubPiket = AdminDataService.subscribeToPiketAreas((data) => {
      setPiketAreasList(data);
    });

    const unsubKajian = AdminDataService.subscribeToKajian((data) => {
      setKajianList(data);
    });

    const unsubChannels = AdminDataService.subscribeToChannels((data) => {
      setChannelsList(data);
    });

    const timeout = setTimeout(() => setLoading(false), 2000);

    return () => {
      clearTimeout(timeout);
      unsubCategories();
      unsubSlides();
      unsubPerms();
      unsubPiket();
      unsubKajian();
      unsubChannels();
    };
  }, []);

  // Handlers

  const handleSaveCategory = async (category: CategoryData) => {
    try {
      if (category.id && !category.id.startsWith('temp_')) {
        await AdminDataService.updateCategory(category.id, category);
        toast({ title: 'Berhasil', description: 'Kategori diperbarui!' });
      } else {
        await AdminDataService.createCategory(category);
        toast({ title: 'Berhasil', description: 'Kategori baru ditambahkan!' });
      }
      setEditingCategory(null);
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal simpan kategori.', variant: 'destructive' });
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const ok = await confirm({
      title: 'Hapus kategori ini?',
      description: 'Kategori Muroqobah akan dihapus permanen dari daftar.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await AdminDataService.deleteCategory(id);
      toast({ title: 'Berhasil', description: 'Kategori dihapus!' });
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal hapus kategori.', variant: 'destructive' });
    }
  };

  const addIndicatorToCategory = async (categoryId: string, indicator: string) => {
    const category = categoriesList.find(c => c.id === categoryId);
    if (category) {
      await AdminDataService.updateCategory(categoryId, {
        indicators: [...(category.indicators || []), indicator]
      });
      setNewIndicator('');
    }
  };

  const removeIndicatorFromCategory = async (categoryId: string, indicatorIndex: number) => {
    const category = categoriesList.find(c => c.id === categoryId);
    if (category) {
      await AdminDataService.updateCategory(categoryId, {
        indicators: (category.indicators || []).filter((_, idx) => idx !== indicatorIndex)
      });
    }
  };

  // Piket Handlers
  const handleSavePiketArea = async (area: any) => {
    try {
      if (area.id && !area.id.startsWith('temp_')) {
        await AdminDataService.updatePiketArea(area.id, area);
        toast({ title: 'Berhasil', description: 'Area piket diperbarui!' });
      } else {
        await AdminDataService.createPiketArea(area);
        toast({ title: 'Berhasil', description: 'Area piket baru ditambahkan!' });
      }
      setEditingPiketArea(null);
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal simpan area piket.', variant: 'destructive' });
    }
  };

  const handleDeletePiketArea = async (id: string) => {
    const ok = await confirm({
      title: 'Hapus area piket ini?',
      description: 'Area piket beserta daftar itemnya akan dihapus permanen.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await AdminDataService.deletePiketArea(id);
      toast({ title: 'Berhasil', description: 'Area piket dihapus!' });
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal hapus area piket.', variant: 'destructive' });
    }
  };

  const addPiketItemToArea = async (areaId: string, item: string) => {
    const area = piketAreasList.find(a => a.id === areaId);
    if (area) {
      await AdminDataService.updatePiketArea(areaId, {
        items: [...(area.items || []), item]
      });
      setNewPiketItem('');
    }
  };

  const removePiketItemFromArea = async (areaId: string, itemIndex: number) => {
    const area = piketAreasList.find(a => a.id === areaId);
    if (area) {
      await AdminDataService.updatePiketArea(areaId, {
        items: (area.items || []).filter((_: any, idx: number) => idx !== itemIndex)
      });
    }
  };

  const handleSaveSlide = async (slide: SlideData) => {
    try {
      if (slide.id && !slide.id.startsWith('temp_')) {
        await AdminDataService.updateSlide(slide.id, slide);
        toast({ title: 'Berhasil', description: 'Slide diperbarui!' });
      } else {
        await AdminDataService.createSlide(slide);
        toast({ title: 'Berhasil', description: 'Slide baru ditambahkan!' });
      }
      setEditingSlide(null);
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal simpan slide.', variant: 'destructive' });
    }
  };

  const handleDeleteSlide = async (id: string) => {
    const ok = await confirm({
      title: 'Hapus slide ini?',
      description: 'Slide kegiatan akan dihapus dari tampilan landing page.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await AdminDataService.deleteSlide(id);
      toast({ title: 'Berhasil', description: 'Slide dihapus!' });
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal hapus slide.', variant: 'destructive' });
    }
  };

  const moveSlide = async (id: string, direction: 'up' | 'down') => {
    const currentIndex = slidesList.findIndex(s => s.id === id);
    if ((direction === 'up' && currentIndex === 0) || (direction === 'down' && currentIndex === slidesList.length - 1)) return;
    
    const newSlides = [...slidesList];
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    [newSlides[currentIndex], newSlides[targetIndex]] = [newSlides[targetIndex], newSlides[currentIndex]];
    
    const updates = newSlides.map((s, idx) => AdminDataService.updateSlide(s.id, { order: idx + 1 }));
    await Promise.all(updates);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setCropModalData({ isOpen: true, imageSrc: reader.result as string });
    };
    reader.readAsDataURL(file);
    // Reset file input
    e.target.value = '';
  };

  const handleCropComplete = (croppedBase64: string) => {
    if (editingSlide) {
      setEditingSlide({ ...editingSlide, image: croppedBase64 });
    }
  };

  const handleSaveKajian = async (kajian: KajianData) => {
    try {
      const finalKajianData = kajianPasteText.trim()
        ? parseKajianFromText(kajianPasteText, kajian)
        : kajian;

      if (kajian.id && !kajian.id.startsWith('temp_')) {
        await AdminDataService.updateKajian(kajian.id, finalKajianData);
        toast({ title: 'Berhasil', description: 'Jadwal kajian diperbarui!' });
      } else {
        await AdminDataService.createKajian(finalKajianData);
        toast({ title: 'Berhasil', description: 'Jadwal kajian baru ditambahkan!' });
      }
      setEditingKajian(null);
      setKajianPasteText('');
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal simpan kajian.', variant: 'destructive' });
    }
  };

  const handleDeleteKajian = async (id: string) => {
    const ok = await confirm({
      title: 'Hapus jadwal kajian ini?',
      description: 'Jadwal kajian akan dihapus permanen dari daftar.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await AdminDataService.deleteKajian(id);
      toast({ title: 'Berhasil', description: 'Jadwal kajian dihapus!' });
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal hapus kajian.', variant: 'destructive' });
    }
  };

  const parseKajianFromText = (rawText: string, currentKajian: KajianData): KajianData => {
    const text = rawText.replace(/\r/g, '').trim();
    if (!text) return currentKajian;

    const lines = text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const firstLine = lines[0] || '';
    const title = firstLine
      .replace(/^KAJIAN\s*/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    const dateLine = lines.find((line) => /(senin|selasa|rabu|kamis|jumat|sabtu|ahad|minggu)/i.test(line) && /\d{1,2}/.test(line));
    const dayMatch = dateLine?.match(/(senin|selasa|rabu|kamis|jumat|sabtu|ahad|minggu)/i);
    const day = dayMatch ? `${dayMatch[1].charAt(0).toUpperCase()}${dayMatch[1].slice(1).toLowerCase()}` : currentKajian.day;

    const monthMap: Record<string, string> = {
      januari: '01',
      februari: '02',
      maret: '03',
      april: '04',
      mei: '05',
      juni: '06',
      juli: '07',
      agustus: '08',
      september: '09',
      oktober: '10',
      november: '11',
      desember: '12'
    };

    let date = currentKajian.date || '';
    if (dateLine) {
      const dateMatch = dateLine.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
      if (dateMatch) {
        const d = dateMatch[1].padStart(2, '0');
        const monthKey = dateMatch[2].toLowerCase();
        const y = dateMatch[3];
        if (monthMap[monthKey]) {
          date = `${y}-${monthMap[monthKey]}-${d}`;
        }
      }
    }

    const ustadzLine = lines.find((line) => /(pemateri|ustadz|ust\.|ustadzah)/i.test(line));
    let ustadz = currentKajian.ustadz;
    if (ustadzLine) {
      const normalized = ustadzLine
        .replace(/^.*?(pemateri|ustadz|ust\.|ustadzah)\s*[:：]?\s*/i, '')
        .trim();
      ustadz = normalized || ustadz;
    }

    const timeMatch = firstLine.match(/(ba['’]?\s?da\s+[a-z]+)/i);
    const time = timeMatch ? timeMatch[1].replace(/\s+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : currentKajian.time;

    const kitabLine = lines.find((line) => /kitab/i.test(line));
    const descParts = [kitabLine, ...lines.filter((line) => /^dari /i.test(line) || /^["“]/.test(line))].filter(Boolean) as string[];
    const desc = descParts.length > 0
      ? descParts.join(' ')
      : (lines.slice(1).join(' ').slice(0, 250) || currentKajian.desc);

    return {
      ...currentKajian,
      title: title || currentKajian.title,
      day,
      date,
      ustadz,
      time,
      desc
    };
  };

  const handleSaveChannel = async (channel: ChannelDakwah) => {
    try {
      if (channel.id && !channel.id.startsWith('temp_')) {
        await AdminDataService.updateChannel(channel.id, channel);
        toast({ title: 'Berhasil', description: 'Channel dakwah diperbarui!' });
      } else {
        await AdminDataService.createChannel(channel);
        toast({ title: 'Berhasil', description: 'Channel baru ditambahkan!' });
      }
      setEditingChannel(null);
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal simpan channel.', variant: 'destructive' });
    }
  };

  const handleDeleteChannel = async (id: string) => {
    const ok = await confirm({
      title: 'Hapus channel dakwah ini?',
      description: 'Channel dakwah akan dihapus dari daftar publikasi.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await AdminDataService.deleteChannel(id);
      toast({ title: 'Berhasil', description: 'Channel dihapus!' });
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal hapus channel.', variant: 'destructive' });
    }
  };

  const updateMenuPermission = async (menuId: string, roles: string[]) => {
    try {
      const existing = menuPermissions.find(mp => mp.menuId === menuId);
      await AdminDataService.updateMenuPermission(menuId, {
        menuId,
        roles,
        menuName: existing?.menuName || menuId,
        description: existing?.description || ''
      });
      toast({ title: 'Berhasil', description: 'Izin menu diperbarui!' });
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal perbarui izin.', variant: 'destructive' });
    }
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Sinkronisasi data sistem...</p>
          </div>
        </div>
      </div>
    );
  }

  const ADMIN_MENUS = [
    { id: 'users', label: 'Akun & Hak Akses', icon: <Users className="w-4 h-4" /> },
    { id: 'master', label: 'Master Data', icon: <Database className="w-4 h-4" /> },
    { id: 'categories', label: 'Muroqobah', icon: <Settings className="w-4 h-4" /> },
    { id: 'stats', label: 'Statistik', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'card-templates', label: 'Template Kartu', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'piket', label: 'Piket (PiSAH)', icon: <ClipboardList className="w-4 h-4" /> },
    { id: 'kajian', label: 'Kajian & Dakwah', icon: <Book className="w-4 h-4" /> },
    { id: 'permissions', label: 'Akses Menu', icon: <Shield className="w-4 h-4" /> },
    { id: 'slides', label: 'Slides Kegiatan', icon: <Image className="w-4 h-4" /> },
    { id: 'poin', label: 'Poin Pelanggaran', icon: <ShieldAlert className="w-4 h-4" /> },
    { id: 'absensi', label: 'Pengaturan Absensi', icon: <Lock className="w-4 h-4" /> },
  ];

  const activeMenu = ADMIN_MENUS.find((menu) => menu.id === activeTab) || ADMIN_MENUS[0];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 sm:space-y-5">
      {/* Executive Clean Header */}
      <div className="bg-white dark:bg-card border border-slate-200/90 dark:border-border rounded-2xl p-4 sm:p-5 md:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shadow-xs shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight leading-snug">
                Panel Pengaturan Admin
              </h1>
              <Badge variant="outline" className="bg-slate-50 dark:bg-muted/50 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-border text-[11px] font-medium hidden sm:inline-flex">
                SiPAKSa Core
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-normal mt-0.5 leading-relaxed">
              Kelola pengguna, master database, hak akses, dan konfigurasi modul sistem
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 bg-slate-50 dark:bg-muted/50 border border-slate-200/80 dark:border-border rounded-full px-3 py-1.5 self-start md:self-auto shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="text-xs text-slate-600 dark:text-slate-300">
            Administrator: <strong className="font-semibold text-slate-800 dark:text-slate-100">{currentUser?.displayName || 'Azali'}</strong>
          </span>
        </div>
      </div>

      <Tabs defaultValue="users" className="w-full space-y-4" value={activeTab} onValueChange={setActiveTab}>
        {/* Mobile Navigation: Clean Active Module Switcher + Drawer */}
        <div className="md:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <button
                type="button"
                className="w-full flex items-center justify-between gap-3 bg-white dark:bg-card hover:bg-slate-50/80 dark:hover:bg-muted/50 active:scale-[0.99] border border-slate-200/90 dark:border-border rounded-2xl p-3 shadow-xs transition-all text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    {activeMenu.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Menu Aktif
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                      {activeMenu.label}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-muted text-slate-700 dark:text-slate-200 text-xs font-semibold shrink-0">
                  <Menu className="w-3.5 h-3.5" />
                  <span>Ganti</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                </div>
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[300px] sm:w-[340px] p-0 border-r-0 rounded-r-2xl overflow-hidden bg-white dark:bg-card">
              <SheetHeader className="p-5 bg-muted text-foreground border-b border-border text-left">
                <SheetTitle className="text-foreground text-base font-bold flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <Settings className="w-4 h-4 text-primary" />
                  </div>
                  Menu Admin
                </SheetTitle>
                <SheetDescription className="text-muted-foreground text-xs mt-1">
                  Pilih modul pengaturan sistem SiPAKSa
                </SheetDescription>
              </SheetHeader>
              <div className="p-3 space-y-1 max-h-[calc(100vh-110px)] overflow-y-auto no-scrollbar">
                {ADMIN_MENUS.map((menu) => {
                  const isActive = activeTab === menu.id;
                  return (
                    <SheetClose asChild key={menu.id}>
                      <button
                        type="button"
                        onClick={() => setActiveTab(menu.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold transition-all ${
                          isActive
                            ? 'bg-primary text-primary-foreground shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <span className={isActive ? 'text-primary-foreground/90' : 'text-slate-600 dark:text-slate-300'}>
                            {menu.icon}
                          </span>
                          <span className="truncate">{menu.label}</span>
                        </span>
                        {isActive && (
                          <span className="w-2 h-2 rounded-full bg-primary-foreground shrink-0" />
                        )}
                      </button>
                    </SheetClose>
                  );
                })}
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Desktop Navigation: Clean Segmented Pill Bar */}
        <div className="hidden md:block bg-slate-100/90 dark:bg-muted p-1.5 rounded-2xl border border-slate-200/80 dark:border-border">
          <div className="flex flex-wrap items-center gap-1">
            {ADMIN_MENUS.map((menu) => {
              const isActive = activeTab === menu.id;
              return (
                <button
                  key={menu.id}
                  type="button"
                  onClick={() => setActiveTab(menu.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-all flex items-center gap-2 select-none ${
                    isActive
                      ? 'bg-white dark:bg-card text-slate-900 dark:text-slate-50 shadow-xs border border-slate-200/80 dark:border-border'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:bg-white/60 border border-transparent'
                  }`}
                >
                  <span className={isActive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}>
                    {menu.icon}
                  </span>
                  <span>{menu.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Outer Tab Content Container */}
        <div className="bg-white dark:bg-card border border-slate-200/90 dark:border-border rounded-2xl p-3.5 sm:p-5 md:p-6 shadow-xs">

        {/* Master Database Tab */}
        <TabsContent value="master" className="space-y-6 mt-0">
           <MasterDatabaseManager />
        </TabsContent>

        {/* Stats Tab */}
        <TabsContent value="stats" className="space-y-6 mt-0">
           <StatsDashboard />
        </TabsContent>

        {/* Users Management Tab */}
        <TabsContent value="users" className="space-y-4 mt-0">
          <div className="bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-150 rounded-xl p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-indigo-950 dark:text-indigo-100">
            <div className="flex items-center gap-2">
              <span className="font-bold text-indigo-700 dark:text-indigo-300 shrink-0">💡 Info Akun:</span>
              <span>Modul ini mengelola <strong>akun login aplikasi & hak akses</strong>. Untuk data kepegawaian resmi (NIP, penugasan, sinkronisasi Hijrah), gunakan menu <strong>Data Kepegawaian</strong>.</span>
            </div>
            <a href="/staff-management" className="shrink-0 text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 font-bold hover:underline self-end sm:self-auto">
              Buka Data Kepegawaian →
            </a>
          </div>
          <UserManagementPage isEmbedded={true} />
        </TabsContent>

        {/* Categories Management Tab */}
        <TabsContent value="categories" className="space-y-6 mt-0">
          <MuroqobahSettingsPage isEmbedded={true} />
        </TabsContent>

        {/* Slides Management Tab */}
        <TabsContent value="slides" className="space-y-6 mt-0">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-50">Manajemen Slide Kegiatan</h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">Kelola slide kegiatan santri di halaman utama</p>
            </div>
            <Button
              className="w-full sm:w-auto"
              onClick={() => setEditingSlide({ id: '', image: '', title: '', desc: '', isActive: true, order: slidesList.length + 1 })}
            >
              <Plus className="w-4 h-4 mr-2" />
              Tambah Slide
            </Button>
          </div>

          <div className="space-y-4">
            {slidesList.map((slide, index) => (
              <Card key={slide.id} className={`${slide.isActive ? 'border-green-200 dark:border-green-800' : 'border-gray-200 opacity-60'}`}>
                <CardContent className="pt-4">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="w-full sm:w-32 h-36 sm:h-20 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                      {slide.image ? (
                        <img
                          src={slide.image}
                          alt={slide.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Image className="w-8 h-8 text-gray-400" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-3">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-base sm:text-lg truncate">{slide.title}</h3>
                          <p className="text-xs sm:text-sm text-gray-600 line-clamp-2">{slide.desc}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant={slide.isActive ? 'default' : 'secondary'}>
                            {slide.isActive ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                          <Badge variant="outline">
                            Urutan {slide.order}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEditingSlide(slide)}>
                          <Edit className="w-4 h-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => moveSlide(slide.id, 'up')}
                          disabled={index === 0}
                        >
                          <ChevronUp className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => moveSlide(slide.id, 'down')}
                          disabled={index === slidesList.length - 1}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleDeleteSlide(slide.id)}>
                          <Trash2 className="w-4 h-4 mr-1" />
                          Hapus
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Edit Slide Modal */}
          {editingSlide && (
            <Card className="border-2 border-blue-200 dark:border-blue-800">
              <CardHeader>
                <CardTitle>{editingSlide.id ? 'Edit Slide' : 'Tambah Slide Baru'}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Image Upload Section */}
                <div className="space-y-3">
                  <Label>Gambar Slide</Label>

                  {/* Preview Image */}
                  {editingSlide.image && (
                    <div className="space-y-2">
                      <div className="w-full aspect-video rounded-lg overflow-hidden bg-gray-100 border-2 border-gray-200">
                        <img
                          src={editingSlide.image}
                          alt="Preview"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect fill="%23ddd" width="100" height="100"/%3E%3Ctext fill="%23999" x="50%25" y="50%25" text-anchor="middle" dy=".3em"%3EError%3C/text%3E%3C/svg%3E';
                          }}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        onClick={() => setCropModalData({ isOpen: true, imageSrc: editingSlide.image })}
                      >
                        <Edit className="w-3 h-3 mr-2" />
                        Crop / Sesuaikan Ulang
                      </Button>
                    </div>
                  )}

                  {/* Upload Button */}
                  <div>
                    <input
                      type="file"
                      id="slide-image-upload"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => document.getElementById('slide-image-upload')?.click()}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      Upload Gambar dari Komputer
                    </Button>
                    <p className="text-xs text-gray-500 mt-1">
                      Format: JPG, PNG, GIF. Maksimal 2MB
                    </p>
                  </div>

                  {/* Separator */}
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-300"></div>
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="px-2 bg-white dark:bg-card text-gray-500">ATAU</span>
                    </div>
                  </div>

                  {/* URL Input */}
                  <div>
                    <Label>URL Gambar</Label>
                    <Input
                      value={editingSlide.image.startsWith('data:') ? '' : editingSlide.image}
                      onChange={(e) => setEditingSlide({ ...editingSlide, image: e.target.value })}
                      placeholder="https://example.com/image.jpg"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Atau gunakan URL gambar dari Unsplash, Pixabay, dll
                    </p>
                  </div>
                </div>
                <div>
                  <Label>Judul Slide</Label>
                  <Input
                    value={editingSlide.title}
                    onChange={(e) => setEditingSlide({ ...editingSlide, title: e.target.value })}
                    placeholder="Contoh: Kegiatan Tahfizh Pagi"
                  />
                </div>
                <div>
                  <Label>Deskripsi</Label>
                  <Input
                    value={editingSlide.desc}
                    onChange={(e) => setEditingSlide({ ...editingSlide, desc: e.target.value })}
                    placeholder="Contoh: Santri sedang menghafal Al-Quran"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={editingSlide.isActive}
                    onChange={(e) => setEditingSlide({ ...editingSlide, isActive: e.target.checked })}
                  />
                  <Label>Slide Aktif</Label>
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => handleSaveSlide(editingSlide)}>
                    <Save className="w-4 h-4 mr-2" />
                    Simpan
                  </Button>
                  <Button variant="outline" onClick={() => setEditingSlide(null)}>
                    Batal
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Piket Areas Management Tab */}
        <TabsContent value="piket" className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-xl md:text-2xl font-bold">Manajemen Indikator Piket</h2>
              <p className="text-sm text-gray-600">Kelola area dan indikator pengecekan (PiSAH)</p>
            </div>
            <Button className="w-full md:w-auto" onClick={() => setEditingPiketArea({ id: '', name: '', icon: '🏠', items: [], isActive: true, order: piketAreasList.length + 1 })}>
              <Plus className="w-4 h-4 mr-2" />
              Tambah Area
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 bg-white dark:bg-card p-2 md:p-4 rounded-xl border border-gray-100 min-h-0 md:min-h-[500px]">
            {/* Sidebar / Topbar for Areas */}
            <div className="md:col-span-1 border-b md:border-b-0 md:border-r border-gray-100 pb-4 md:pb-0 md:pr-4">
              <div className="flex md:flex-col overflow-x-auto md:overflow-x-visible gap-1 pb-2 md:pb-0 hide-scrollbar">
                {piketAreasList.map((area) => (
                  <button
                    key={area.id}
                    onClick={() => setEditingPiketArea(area)}
                    style={{
                      display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
                      borderRadius: 10, width: "auto", minWidth: "120px", textAlign: "left", transition: "all 0.2s",
                      background: editingPiketArea?.id === area.id ? "#10b98115" : "transparent",
                      color: editingPiketArea?.id === area.id ? "#10b981" : "#4b5563",
                      fontWeight: editingPiketArea?.id === area.id ? 700 : 500,
                      border: "none", cursor: "pointer", whiteSpace: "nowrap"
                    }}
                    className="md:w-full"
                  >
                    <span className="text-lg">{area.icon}</span>
                    <span className="flex-1 truncate text-sm">{area.name}</span>
                    {!area.isActive && <Badge variant="secondary" className="scale-75 hidden md:inline-flex">Off</Badge>}
                  </button>
                ))}
              </div>
            </div>

            {/* Content Editor */}
            <div className="md:col-span-3 pt-4 md:pt-0">
              {editingPiketArea ? (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b pb-4">
                    <div>
                      <h3 className="text-lg md:text-xl font-bold flex items-center gap-2">
                        <span className="text-2xl">{editingPiketArea.icon}</span>
                        {editingPiketArea.name}
                      </h3>
                      <p className="text-xs text-gray-500 mt-1">ID DB: {editingPiketArea.id}</p>
                    </div>
                    <div className="flex gap-2 w-full sm:w-auto">
                       <Button size="sm" variant="outline" className="flex-1 sm:flex-none justify-center" onClick={async () => {
                         const name = await prompt({
                           title: 'Ganti nama area',
                           label: 'Nama area',
                           defaultValue: editingPiketArea.name,
                         });
                         if (!name) return;
                         const icon = await prompt({
                           title: 'Ganti icon area',
                           label: 'Icon',
                           defaultValue: editingPiketArea.icon,
                         });
                         if (!icon) return;
                         handleSavePiketArea({ ...editingPiketArea, name, icon });
                       }}>
                         <Edit className="w-4 h-4 mr-1" />
                         Rename
                       </Button>
                       <Button size="sm" variant="outline" className="flex-1 sm:flex-none justify-center text-red-500 dark:text-red-400" onClick={() => handleDeletePiketArea(editingPiketArea.id)}>
                         <Trash2 className="w-4 h-4" />
                       </Button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <Label className="font-semibold text-base md:text-lg block">Indikator Pengecekan</Label>
                    <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                      {editingPiketArea.items?.map((item: string, index: number) => (
                        <div key={index} className="flex items-center justify-between bg-blue-50/30 dark:bg-blue-950/30 border border-blue-100/50 dark:border-blue-800 p-3 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors">
                          <span className="text-sm font-medium pr-4">{index + 1}. {item}</span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-500 flex-shrink-0"
                            onClick={() => removePiketItemFromArea(editingPiketArea.id, index)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                      {(!editingPiketArea.items || editingPiketArea.items.length === 0) && (
                        <div className="text-center py-8 text-gray-400 text-sm italic">Belum ada indikator</div>
                      )}
                    </div>
                    
                    <div className="flex flex-col sm:flex-row gap-2 mt-4 pt-4 border-t">
                      <Input
                        placeholder="Ketik indikator baru..."
                        className="rounded-xl border-gray-200"
                        value={newPiketItem}
                        onChange={(e) => setNewPiketItem(e.target.value)}
                        onKeyPress={(e) => {
                          if (e.key === 'Enter' && newPiketItem.trim()) {
                            addPiketItemToArea(editingPiketArea.id, newPiketItem.trim());
                            setNewPiketItem('');
                          }
                        }}
                      />
                      <Button
                        className="bg-blue-600 hover:bg-blue-700 shrink-0"
                        onClick={() => {
                          if (newPiketItem.trim()) {
                            addPiketItemToArea(editingPiketArea.id, newPiketItem.trim());
                            setNewPiketItem('');
                          }
                        }}
                      >
                        <Plus className="w-4 h-4 mr-2 sm:mr-0" />
                        <span className="sm:hidden">Tambah</span>
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-20 md:h-full flex flex-col items-center justify-center text-gray-400 opacity-60 italic text-center">
                  <ClipboardList size={48} className="mb-4" />
                  <p>Pilih area di sebelah {window.innerWidth < 768 ? 'atas' : 'kiri'} untuk mengelola indikator</p>
                </div>
              )}
            </div>
          </div>

          {/* New Area Dialog (simplified for inline) */}
          {editingPiketArea && !editingPiketArea.id && (
             <Card className="mt-6 border-2 border-blue-200 dark:border-blue-800">
                <CardHeader><CardTitle>Tambah Area Baru</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                   <div className="grid grid-cols-2 gap-4">
                      <div><Label>Nama</Label><Input value={editingPiketArea.name} onChange={e=>setEditingPiketArea({...editingPiketArea, name:e.target.value})} /></div>
                      <div><Label>Icon</Label><Input value={editingPiketArea.icon} onChange={e=>setEditingPiketArea({...editingPiketArea, icon:e.target.value})} /></div>
                   </div>
                   <div className="flex gap-2">
                      <Button onClick={()=>handleSavePiketArea(editingPiketArea)}>Simpan</Button>
                      <Button variant="outline" onClick={()=>setEditingPiketArea(null)}>Batal</Button>
                   </div>
                </CardContent>
             </Card>
          )}
        </TabsContent>

        <TabsContent value="permissions" className="space-y-6">
          <MenuAccessManager />
        </TabsContent>

        {/* Manajemen Poin Tab */}
        <TabsContent value="poin" className="space-y-6">
          <ViolationTypeManagement refetchStudents={refetchStudents} />
        </TabsContent>

        {/* Pengaturan Absensi Tab */}
        <TabsContent value="absensi" className="space-y-6">
          <AttendanceSettings />
        </TabsContent>

        {/* Kajian & Dakwah Management Tab */}
        <TabsContent value="kajian" className="space-y-10">
          {/* Jadwal Kajian */}
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold">Jadwal Kajian</h2>
                <p className="text-gray-600">Kelola jadwal kajian rutin dan tematik</p>
              </div>
              <Button onClick={() => setEditingKajian({ id: '', title: '', ustadz: '', date: '', day: 'Setiap Hari', time: 'Ba\'da Maghrib', location: 'Masjid IC At Tauhid', desc: '', isActive: true, type: 'rutin' })}>
                <Plus className="w-4 h-4 mr-2" />
                Tambah Kajian
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {kajianList.map((kajian) => (
                <Card key={kajian.id} className={`${kajian.isActive ? 'border-emerald-200 dark:border-emerald-800' : 'border-gray-200 opacity-60'}`}>
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{kajian.title}</CardTitle>
                        <CardDescription>{kajian.ustadz}</CardDescription>
                      </div>
                      <Badge variant={kajian.isActive ? 'default' : 'secondary'}>
                        {kajian.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 text-sm text-gray-600">
                      <div><span className="font-bold">Tanggal:</span> {kajian.date || '-'}</div>
                      <div><span className="font-bold">Hari:</span> {kajian.day}</div>
                      <div><span className="font-bold">Waktu:</span> {kajian.time}</div>
                      <div className="col-span-2"><span className="font-bold">Lokasi:</span> {kajian.location}</div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Button size="sm" variant="outline" onClick={() => setEditingKajian(kajian)}>
                        <Edit className="w-4 h-4 mr-1" /> Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDeleteKajian(kajian.id)}>
                        <Trash2 className="w-4 h-4 mr-1 text-red-500 dark:text-red-400" /> Hapus
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          <hr />

          {/* Channel Dakwah */}
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold">Channel Dakwah</h2>
                <p className="text-gray-600">Kelola media dakwah sunnah (Youtube, FB, dsb)</p>
              </div>
              <Button onClick={() => setEditingChannel({ id: '', name: '', platform: 'YouTube', url: '', icon: '', isActive: true })}>
                <Plus className="w-4 h-4 mr-2" />
                Tambah Channel
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {channelsList.map((channel) => (
                <Card key={channel.id} className={`${channel.isActive ? 'border-blue-200 dark:border-blue-800' : 'border-gray-200 opacity-60'}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-slate-100 dark:bg-muted rounded-full flex items-center justify-center">
                        {channel.platform.toLowerCase() === 'youtube' ? <Youtube className="text-red-700 dark:text-red-400" /> : <Radio />}
                      </div>
                      <div>
                        <h3 className="font-bold">{channel.name}</h3>
                        <p className="text-xs text-gray-500 uppercase tracking-widest">{channel.platform}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => setEditingChannel(channel)}>Edit</Button>
                      <Button size="sm" variant="outline" onClick={() => handleDeleteChannel(channel.id)}><Trash2 className="w-4 h-4 text-red-500 dark:text-red-400" /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Edit Kajian Dialog */}
          <Dialog open={!!editingKajian} onOpenChange={(open) => !open && setEditingKajian(null)}>
            <DialogContent className="rounded-2xl w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingKajian?.id ? 'Edit Kajian' : 'Tambah Kajian Baru'}</DialogTitle>
              </DialogHeader>
              {editingKajian && (
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Tempel Teks Jadwal (Auto Isi)</Label>
                    <textarea
                      value={kajianPasteText}
                      onChange={(e) => setKajianPasteText(e.target.value)}
                      placeholder="Paste pengumuman kajian di sini..."
                      className="w-full min-h-28 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    />
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          if (!editingKajian) return;
                          setEditingKajian(parseKajianFromText(kajianPasteText, editingKajian));
                        }}
                      >
                        Isi Otomatis dari Teks
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label>Judul Kajian</Label>
                    <Input value={editingKajian.title} onChange={e => setEditingKajian({...editingKajian, title: e.target.value})} placeholder="Contoh: Pembahasan Kitab Tauhid" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Ustadz</Label>
                      <Input value={editingKajian.ustadz} onChange={e => setEditingKajian({...editingKajian, ustadz: e.target.value})} placeholder="Nama Pemateri" />
                    </div>
                    <div>
                      <Label>Tanggal</Label>
                      <Input type="date" value={editingKajian.date || ''} onChange={e => setEditingKajian({...editingKajian, date: e.target.value})} />
                    </div>
                    <div>
                      <Label>Hari</Label>
                      <Input value={editingKajian.day} onChange={e => setEditingKajian({...editingKajian, day: e.target.value})} placeholder="Setiap Sabtu" />
                    </div>
                    <div>
                      <Label>Waktu</Label>
                      <Input value={editingKajian.time} onChange={e => setEditingKajian({...editingKajian, time: e.target.value})} placeholder="16:00 - Selesai" />
                    </div>
                    <div>
                      <Label>Tipe</Label>
                      <Select value={editingKajian.type} onValueChange={(val: any) => setEditingKajian({...editingKajian, type: val})}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="rutin">Rutin</SelectItem>
                          <SelectItem value="tematik">Tematik</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <Label>Lokasi</Label>
                    <Input value={editingKajian.location} onChange={e => setEditingKajian({...editingKajian, location: e.target.value})} placeholder="Masjid IC At Tauhid" />
                  </div>
                  <div>
                    <Label>Deskripsi (Opsional)</Label>
                    <Input value={editingKajian.desc} onChange={e => setEditingKajian({...editingKajian, desc: e.target.value})} />
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={editingKajian.isActive} onChange={e => setEditingKajian({...editingKajian, isActive: e.target.checked})} id="kajian-active" />
                    <Label htmlFor="kajian-active">Tampilkan Publik</Label>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditingKajian(null)}>Batal</Button>
                <Button onClick={() => handleSaveKajian(editingKajian!)}>Simpan</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Edit Channel Dialog */}
          <Dialog open={!!editingChannel} onOpenChange={(open) => !open && setEditingChannel(null)}>
            <DialogContent className="rounded-2xl w-[95vw] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingChannel?.id ? 'Edit Channel' : 'Tambah Channel Baru'}</DialogTitle>
              </DialogHeader>
              {editingChannel && (
                <div className="space-y-4 py-4">
                  <div>
                    <Label>Nama Channel</Label>
                    <Input value={editingChannel.name} onChange={e => setEditingChannel({...editingChannel, name: e.target.value})} placeholder="Contoh: Media IC At Tauhid" />
                  </div>
                  <div>
                    <Label>Platform</Label>
                    <Select value={editingChannel.platform} onValueChange={val => setEditingChannel({...editingChannel, platform: val})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="YouTube">YouTube</SelectItem>
                        <SelectItem value="Facebook">Facebook</SelectItem>
                        <SelectItem value="Instagram">Instagram</SelectItem>
                        <SelectItem value="Telegram">Telegram</SelectItem>
                        <SelectItem value="Website">Website</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>URL Link</Label>
                    <Input value={editingChannel.url} onChange={e => setEditingChannel({...editingChannel, url: e.target.value})} placeholder="https://youtube.com/..." />
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={editingChannel.isActive} onChange={e => setEditingChannel({...editingChannel, isActive: e.target.checked})} id="channel-active" />
                    <Label htmlFor="channel-active">Tampilkan Publik</Label>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditingChannel(null)}>Batal</Button>
                <Button onClick={() => handleSaveChannel(editingChannel!)}>Simpan</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Template Kartu Santri Tab */}
        <TabsContent value="card-templates" className="space-y-6">
          <CardTemplateManager />
        </TabsContent>

        </div>
      </Tabs>

      {/* Image Cropper Modal */}
      {cropModalData.isOpen && (
        <ImageCropperModal
          isOpen={cropModalData.isOpen}
          imageSrc={cropModalData.imageSrc}
          onClose={() => setCropModalData({ isOpen: false, imageSrc: '' })}
          onCropComplete={handleCropComplete}
          aspectRatio={16 / 9}
        />
      )}
    </div >
  );
};

export default AdminPanelPage;