import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  AlertTriangle, 
  Plus, 
  Edit, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Database, 
  Search, 
  Save, 
  X,
  FileSpreadsheet,
  CheckCircle2
} from 'lucide-react';
import { 
  G, 
  GL, 
  BG, 
  BORDER, 
  TEXT, 
  MUTED, 
  OK, 
  DANGER, 
  A,
  cardStyle, 
  btnStyle, 
  inpStyle, 
  lblStyle, 
  SHADOW 
} from '@/utils/monicaShared';
import { AdminDataService } from '@/services/adminDataService';
import { violationTypesApi } from '@/services/sipaksaApi';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';

export default function MasterDatabaseManager() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState<'guru' | 'vio'>('guru');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Data States
  const [roster, setRoster] = useState<any[]>([]);
  const [vioTypes, setVioTypes] = useState<any[]>([]);

  // UI Control
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkData, setBulkData] = useState("");

  useEffect(() => {
    setLoading(true);
    const unsubRoster = AdminDataService.subscribeToRoster(setRoster);
    const unsubVio = AdminDataService.subscribeToViolationTypes(setVioTypes);

    const timer = setTimeout(() => setLoading(false), 800);
    return () => { 
      unsubRoster(); 
      unsubVio();
      clearTimeout(timer);
    };
  }, []);

  const filteredData = useMemo(() => {
    const list = activeTab === 'guru' ? roster : vioTypes;
    const q = searchQuery.toLowerCase();
    return list.filter(item => 
      (item.nama || item.name || "").toLowerCase().includes(q) ||
      (item.jabatan || item.kelas || "").toLowerCase().includes(q)
    ).sort((a,b) => {
      if (activeTab === 'guru') return (Number(a.order) || 0) - (Number(b.order) || 0);
      return 0;
    });
  }, [activeTab, roster, vioTypes, searchQuery]);

  const handleMoveGuru = async (item: any, direction: number) => {
    const sortedRoster = [...roster].sort((a,b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    const idx = sortedRoster.findIndex(g => g.id === item.id);
    if (idx === -1) return;
    
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= sortedRoster.length) return;

    const targetItem = sortedRoster[targetIdx];
    const prevOrder = Number(item.order) || 0;
    const targetOrder = Number(targetItem.order) || 0;

    const updates: any = {};
    updates[`roster/${item.id}/order`] = targetOrder;
    updates[`roster/${targetItem.id}/order`] = prevOrder;

    await AdminDataService.bulkUpdate(updates);
  };

  const handleSaveItem = async () => {
    if (!editingItem) return;

    if (activeTab === 'vio') {
      const name = String(editingItem.name ?? editingItem.nama ?? '').trim();
      if (!name) return;
      const savedId = editingItem.id && !String(editingItem.id).startsWith('predefined-')
        ? String(editingItem.id)
        : undefined;
      await violationTypesApi.simpan({
        id: savedId,
        name,
        points: Number(editingItem.points ?? 1),
        icon: editingItem.icon ?? null,
      });
      AdminDataService.clearViolationTypesCache();
      setVioTypes(await AdminDataService.getViolationTypes());
      setEditingItem(null);
      return;
    }

    const path = 'roster';
    const updates: any = {};
    const id = editingItem.id || `NEW_${Date.now()}`;
    
    const dataToSave = { ...editingItem };
    delete dataToSave.id;

    if (!editingItem.id && activeTab === 'guru') {
      dataToSave.order = (roster.length || 0) + 1;
    }

    updates[`${path}/${id}`] = dataToSave;
    await AdminDataService.bulkUpdate(updates);
    setEditingItem(null);
  };

  const handleDeleteItem = async (id: string) => {
    const confirmed = await confirm({
      title: 'Hapus data ini?',
      description: 'Data akan dihapus selamanya dan tidak dapat dikembalikan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    if (activeTab === 'vio') {
      if (!String(id).startsWith('predefined-')) {
        await violationTypesApi.hapus(id);
      }
      AdminDataService.clearViolationTypesCache();
      setVioTypes(await AdminDataService.getViolationTypes());
      return;
    }
    const updates: any = {};
    updates[`roster/${id}`] = null;
    await AdminDataService.bulkUpdate(updates);
  };

  const handleBulkImport = async () => {
    if (!bulkData.trim()) return;
    const lines = bulkData.split('\n');
    const updates: any = {};
    lines.forEach((line, idx) => {
       const parts = line.split('\t').map(p => p.trim());
       if (parts.length < 1 || !parts[0]) return;
       
       const id = `IM_${Date.now()}_${idx}`;
       updates[`roster/${id}`] = {
          nama: parts[0],
          jabatan: parts[1] || "Guru",
          lembaga: parts[2] || "IC_At_Tauhid",
          jenisKelamin: parts[3] || "Ikhwan",
          order: (roster.length || 0) + idx + 1
       };
    });

    await AdminDataService.bulkUpdate(updates);
    setShowBulkImport(false);
    setBulkData("");
    toast({ title: 'Impor Berhasil!', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="flex bg-gray-100/50 p-1.5 rounded-[1.75rem] border border-gray-100">
        {[
          { id: 'guru', label: 'Guru (Roster)', icon: <Users size={16} /> },
          { id: 'vio', label: 'Pelanggaran', icon: <AlertTriangle size={16} /> },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-[1.5rem] font-black text-[10px] uppercase tracking-wider transition-all ${activeTab === tab.id ? 'bg-white text-emerald-800 shadow-sm border border-emerald-50' : 'text-gray-400 hover:text-gray-600'}`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
           <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
           <input 
             placeholder={activeTab === 'guru' ? "Cari nama guru..." : "Cari jenis pelanggaran..."}
             className="w-full bg-white border border-gray-200 rounded-2xl h-12 pl-12 pr-4 text-sm font-bold focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none"
             value={searchQuery}
             onChange={e => setSearchQuery(e.target.value)}
           />
        </div>
        <div className="flex gap-2">
           <button 
             onClick={() => setShowBulkImport(true)}
             className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-4 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all border border-emerald-100 flex items-center gap-2"
           >
              <FileSpreadsheet size={16} /> Bulk Paste
           </button>
           <button 
             onClick={() => setEditingItem({ nama: "", name: "", jabatan: "", kelas: "" })}
             className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-emerald-200 flex items-center gap-2"
           >
              <Plus size={16} /> Tambah Baru
           </button>
        </div>
      </div>

      {loading ? (
        <div className="p-20 text-center">
           <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
           <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Memuat Database...</p>
        </div>
      ) : (
        <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
           <div className="divide-y divide-gray-50 max-h-[500px] overflow-y-auto no-scrollbar">
              {filteredData.length > 0 ? filteredData.map((item, idx) => (
                <div key={item.id} className="p-4 flex items-center justify-between hover:bg-emerald-50/10 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-gray-50 rounded-2xl flex items-center justify-center text-[10px] font-black text-gray-400">
                      {activeTab === 'vio' ? (item.icon || "⚠️") : (item.nama || item.name || "?").split(" ").map((n:any)=>n[0]).slice(0,2).join("")}
                    </div>
                    <div>
                      <div className="text-sm font-black text-gray-800 uppercase tracking-tight">{item.nama || item.name}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[9px] font-bold text-gray-400 uppercase">{item.jabatan || item.kelas || "Data"}</span>
                        {activeTab === 'guru' && <span className="text-[9px] font-black text-emerald-600">#{item.order}</span>}
                        {activeTab === 'vio' && <span className="text-[9px] font-black text-amber-600">{item.points} PTS</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeTab === 'guru' && (
                      <div className="flex flex-col mr-2">
                         <button onClick={() => handleMoveGuru(item, -1)} className="p-1 text-gray-300 hover:text-emerald-500 transition-colors"><ArrowUp size={14}/></button>
                         <button onClick={() => handleMoveGuru(item, 1)} className="p-1 text-gray-300 hover:text-emerald-500 transition-colors"><ArrowDown size={14}/></button>
                      </div>
                    )}
                    <button onClick={() => setEditingItem(item)} className="p-2.5 bg-gray-50 text-gray-500 hover:bg-emerald-50 hover:text-emerald-600 rounded-xl transition-all"><Edit size={14} /></button>
                    <button onClick={() => handleDeleteItem(item.id)} className="p-2.5 bg-gray-50 text-gray-500 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition-all"><Trash2 size={14} /></button>
                  </div>
                </div>
              )) : (
                <div className="p-20 text-center opacity-30">
                   <div className="text-4xl mb-2">📁</div>
                   <p className="text-[10px] font-black uppercase tracking-widest">Database Kosong</p>
                </div>
              )}
           </div>
        </div>
      )}

      {/* Editing Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
           <div className="bg-white w-full max-w-sm rounded-[2.5rem] p-6 shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between mb-6">
                 <div>
                    <h3 className="text-xs font-black uppercase tracking-widest text-emerald-900">Edit Data {activeTab.toUpperCase()}</h3>
                    <div className="h-1 w-8 bg-emerald-500 rounded-full mt-1" />
                 </div>
                 <button onClick={() => setEditingItem(null)} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><X size={20} /></button>
              </div>

              <div className="space-y-4">
                 <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-gray-400 uppercase ml-1">Nama / Judul</label>
                    <input 
                      value={editingItem.nama || editingItem.name || ""} 
                      onChange={e => setEditingItem({ ...editingItem, [activeTab === 'vio' ? 'name' : 'nama']: e.target.value })}
                      className="w-full bg-gray-50 border border-transparent focus:bg-white focus:border-emerald-500 rounded-2xl h-12 px-4 text-sm font-bold transition-all outline-none"
                    />
                 </div>

                 {activeTab === 'guru' && (
                   <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-gray-400 uppercase ml-1">Jabatan</label>
                      <input 
                        value={editingItem.jabatan || ""} 
                        onChange={e => setEditingItem({ ...editingItem, jabatan: e.target.value })}
                        className="w-full bg-gray-50 border border-transparent focus:bg-white focus:border-emerald-500 rounded-2xl h-12 px-4 text-sm font-bold transition-all outline-none"
                      />
                   </div>
                 )}

                 {activeTab === 'vio' && (
                   <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black text-gray-400 uppercase ml-1">Icon</label>
                         <input 
                           value={editingItem.icon || "⚠️"} 
                           onChange={e => setEditingItem({ ...editingItem, icon: e.target.value })}
                           className="w-full bg-gray-50 border border-transparent focus:bg-white focus:border-emerald-500 rounded-2xl h-12 px-4 text-sm font-bold transition-all outline-none"
                         />
                      </div>
                      <div className="space-y-1.5">
                         <label className="text-[10px] font-black text-gray-400 uppercase ml-1">Poin</label>
                         <input 
                           type="number"
                           value={editingItem.points || 0} 
                           onChange={e => setEditingItem({ ...editingItem, points: Number(e.target.value) })}
                           className="w-full bg-gray-50 border border-transparent focus:bg-white focus:border-emerald-500 rounded-2xl h-12 px-4 text-sm font-bold transition-all outline-none"
                         />
                      </div>
                   </div>
                 )}

                 <button 
                   onClick={handleSaveItem}
                   className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest py-4 rounded-2xl transition-all shadow-lg shadow-emerald-200 active:scale-95"
                 >
                   Simpan Perubahan
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showBulkImport && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-emerald-900/40 backdrop-blur-sm animate-in fade-in duration-200">
           <div className="bg-white w-full max-w-lg rounded-[3rem] p-8 shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between mb-6">
                 <div>
                    <h3 className="text-sm font-black uppercase tracking-widest text-emerald-900">Bulk Paste: {activeTab.toUpperCase()}</h3>
                    <p className="text-[10px] text-gray-400 font-bold mt-1">Tempel data dari Excel (Nama [TAB] Kelas/Jabatan)</p>
                 </div>
                 <button onClick={() => setShowBulkImport(false)} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><X size={20} /></button>
              </div>

              <textarea 
                value={bulkData}
                onChange={e => setBulkData(e.target.value)}
                placeholder="Fulan bin Fulan\tJabatan Guru\nFulanah binti Fulan\tJabatan Wali Kelas"
                className="w-full h-64 bg-gray-50 border border-dashed border-gray-200 rounded-3xl p-6 text-xs font-mono focus:bg-white focus:border-emerald-500 transition-all outline-none no-scrollbar"
              />

              <div className="flex gap-4 mt-8">
                 <button 
                   onClick={() => setShowBulkImport(false)}
                   className="flex-1 bg-gray-100 text-gray-500 font-black text-[10px] uppercase tracking-widest py-4 rounded-2xl transition-all active:scale-95"
                 >
                   Batal
                 </button>
                 <button 
                   onClick={handleBulkImport}
                   className="flex-[2] bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[10px] uppercase tracking-widest py-4 rounded-2xl transition-all shadow-lg shadow-emerald-200 active:scale-95 flex items-center justify-center gap-2"
                 >
                   <CheckCircle2 size={16} /> Impor Sekarang
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
