import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm, usePrompt } from '@/components/layout';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ChevronLeft, Plus, Trash2, Edit2, GripVertical, Settings2, ShieldCheck, Save } from 'lucide-react';
import { MuroqobahService } from '@/services/muroqobahService';
import { cn } from '@/lib/utils';

export default function MuroqobahSettingsPage({ isEmbedded = false }: { isEmbedded?: boolean }) {
  const { role } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin';
  const { toast } = useToast();
  const confirm = useConfirm();
  const prompt = usePrompt();
  
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [isCatDialogOpen, setIsCatDialogOpen] = useState(false);
  const [editingCatIndex, setEditingCatIndex] = useState<number | null>(null);
  
  // Category Form State
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('🌅');
  const [catColor, setCatColor] = useState('#F59E0B');
  
  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const data = await MuroqobahService.getSettings();
        setCategories(JSON.parse(JSON.stringify(data))); // Deep copy
      } catch (e) {
        console.error(e);
        toast({ title: 'Gagal memuat pengaturan', variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, [toast]);

  const handleSaveSettings = async () => {
    if (!isAdmin) return;
    setSaving(true);
    try {
      await MuroqobahService.saveSettings(categories);
      toast({ title: 'Pengaturan disimpan', description: 'Kategori Muroqobah berhasil diperbarui.' });
    } catch (error) {
      console.error(error);
      toast({ title: 'Gagal menyimpan pengaturan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const openAddCategory = () => {
    setCatName('');
    setCatIcon('🌅');
    setCatColor('#F59E0B');
    setEditingCatIndex(null);
    setIsCatDialogOpen(true);
  };

  const openEditCategory = (index: number) => {
    const cat = categories[index];
    setCatName(cat.name);
    setCatIcon(cat.icon);
    setCatColor(cat.color);
    setEditingCatIndex(index);
    setIsCatDialogOpen(true);
  };

  const handleSaveCategory = () => {
    if (!catName) {
      toast({ title: 'Nama kategori wajib diisi', variant: 'destructive' });
      return;
    }
    
    const newCats = [...categories];
    const catData = {
      id: editingCatIndex !== null ? newCats[editingCatIndex].id : `cat_${Date.now()}`,
      name: catName,
      icon: catIcon,
      color: catColor,
      items: editingCatIndex !== null ? newCats[editingCatIndex].items : []
    };

    if (editingCatIndex !== null) {
      newCats[editingCatIndex] = catData;
    } else {
      newCats.push(catData);
    }

    setCategories(newCats);
    setIsCatDialogOpen(false);
  };

  const handleDeleteCategory = async (index: number) => {
    const ok = await confirm({
      title: 'Hapus kategori ini?',
      description: 'Seluruh indikator di dalam kategori ini juga akan dihapus.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    const newCats = [...categories];
    newCats.splice(index, 1);
    setCategories(newCats);
  };

  const handleAddItem = async (catIndex: number) => {
    const newItem = await prompt({
      title: 'Tambah indikator/tugas',
      label: 'Nama indikator/tugas',
    });
    if (!newItem || !newItem.trim()) return;
    const newCats = [...categories];
    if (!newCats[catIndex].items) {
      newCats[catIndex].items = [];
    }
    newCats[catIndex].items.push(newItem.trim());
    setCategories(newCats);
  };

  const handleEditItem = async (catIndex: number, itemIndex: number) => {
    if (!categories[catIndex].items) return;
    const currentItem = categories[catIndex].items[itemIndex];
    const newItem = await prompt({
      title: 'Edit tugas',
      label: 'Nama indikator/tugas',
      defaultValue: currentItem,
    });
    if (newItem !== null && newItem.trim() !== '') {
      const newCats = [...categories];
      newCats[catIndex].items[itemIndex] = newItem.trim();
      setCategories(newCats);
    }
  };

  const handleDeleteItem = async (catIndex: number, itemIndex: number) => {
    const ok = await confirm({
      title: 'Hapus tugas ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    const newCats = [...categories];
    if (newCats[catIndex].items) {
      newCats[catIndex].items.splice(itemIndex, 1);
      setCategories(newCats);
    }
  };

  if (!isAdmin) {
    return <div className="p-8 text-center text-red-500 font-bold">Akses Ditolak</div>;
  }

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Memuat pengaturan...</div>;
  }

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6 max-w-5xl">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-4">
        <div className="flex items-center gap-4 mb-4 md:mb-0">
          {!isEmbedded && (
            <button 
              onClick={() => window.history.back()} 
              className="w-10 h-10 rounded-full bg-slate-200/50 text-slate-600 flex items-center justify-center hover:bg-slate-300 transition-all"
            >
              <ChevronLeft size={20} />
            </button>
          )}
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-2">
              <Settings2 className="text-indigo-600" />
              Pengaturan Muroqobah
            </h1>
            <p className="text-gray-500">Kustomisasi kategori & indikator checklist asrama.</p>
          </div>
        </div>
        
        <Button onClick={handleSaveSettings} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700 w-full md:w-auto gap-2 text-white">
          <Save size={18} />
          {saving ? 'Menyimpan...' : 'Simpan Semua Perubahan'}
        </Button>
      </div>

      <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl mb-6">
        <h4 className="text-sm font-bold text-amber-800 flex items-center gap-2">
          <ShieldCheck size={16} /> Informasi Penting
        </h4>
        <p className="text-xs text-amber-700 mt-1">
          Perubahan pada indikator ini akan langsung berlaku pada form input Muroqobah. 
          Indikator yang dihapus tidak akan ditampilkan lagi, namun persentase laporan lama yang sudah dinilai akan tetap aman.
        </p>
      </div>

      <div className="space-y-6">
        {categories.map((cat, catIdx) => (
          <Card key={cat.id} className="border border-slate-200 shadow-sm overflow-hidden">
            <CardHeader className="bg-slate-50 border-b p-4 flex flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <div 
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-xl shadow-sm"
                  style={{ backgroundColor: cat.color + '20', color: cat.color }}
                >
                  {cat.icon}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">{cat.name}</h3>
                  <p className="text-[10px] text-slate-500">{(cat.items || []).length} Indikator Tugas</p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => openEditCategory(catIdx)} className="h-8">
                  <Edit2 size={14} className="mr-1" /> Edit Kategori
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleDeleteCategory(catIdx)} className="h-8 text-rose-500 hover:bg-rose-50 hover:text-rose-600">
                  <Trash2 size={14} />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {(cat.items || []).map((item: string, itemIdx: number) => (
                  <div key={itemIdx} className="flex items-center justify-between p-3 px-6 hover:bg-slate-50 transition-colors group">
                    <div className="flex items-center gap-3 flex-1">
                      <GripVertical size={16} className="text-slate-300 cursor-grab" />
                      <span className="text-sm text-slate-700 font-medium">{item}</span>
                    </div>
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-indigo-500 hover:bg-indigo-50" onClick={() => handleEditItem(catIdx, itemIdx)}>
                        <Edit2 size={14} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500 hover:bg-rose-50" onClick={() => handleDeleteItem(catIdx, itemIdx)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                ))}
                
                <div className="p-3 px-6 bg-slate-50/50">
                  <Button variant="ghost" size="sm" onClick={() => handleAddItem(catIdx)} className="text-indigo-600 font-bold hover:bg-indigo-100/50 text-xs w-full justify-start border border-dashed border-indigo-200">
                    <Plus size={14} className="mr-2" /> Tambah Indikator Baru di Sini
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Button onClick={openAddCategory} className="w-full mt-4 h-14 border-2 border-dashed border-slate-300 bg-transparent text-slate-600 hover:bg-slate-50 hover:border-slate-400 font-bold">
        <Plus className="mr-2" /> BUAT KATEGORI BARU
      </Button>

      {/* Dialog Add/Edit Category */}
      <Dialog open={isCatDialogOpen} onOpenChange={setIsCatDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCatIndex !== null ? 'Edit Kategori' : 'Tambah Kategori Baru'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nama Kategori</Label>
              <Input value={catName} onChange={e => setCatName(e.target.value)} placeholder="Contoh: Kegiatan Sore & Maghrib" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Ikon (Emoji)</Label>
                <Input value={catIcon} onChange={e => setCatIcon(e.target.value)} placeholder="🌅" className="text-xl text-center" />
              </div>
              <div className="space-y-2">
                <Label>Warna Tema</Label>
                <div className="flex gap-2 items-center h-10">
                  <input type="color" value={catColor} onChange={e => setCatColor(e.target.value)} className="w-10 h-10 rounded cursor-pointer border-0 p-0" />
                  <span className="text-xs text-slate-500 font-mono">{catColor}</span>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCatDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSaveCategory}>Simpan Kategori</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
