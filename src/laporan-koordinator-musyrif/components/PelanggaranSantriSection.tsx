import React, { useState, useMemo } from 'react';
import { Santri, PelanggaranSantriItem, StatusPelanggaran, KategoriPelanggaran } from '../types';
import { SearchableSantriDropdown } from './SearchableSantriDropdown';
import { TEMPLATE_PELANGGARAN, DAFTAR_KELAS } from '../data/initialData';
import { VioTypeParsed } from '@/services/pedomanService';
import { LaporanMusyrifService } from '@/services/laporanMusyrifService';
import { useToast } from '@/components/ui/use-toast';
import { 
  Plus, 
  Trash2, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  ShieldAlert, 
  Sparkles, 
  BookOpen, 
  ExternalLink, 
  RefreshCw,
  Search,
  X,
  Check,
  ChevronRight
} from 'lucide-react';

interface Props {
  pelanggaranList: PelanggaranSantriItem[];
  santriDatabase: Santri[];
  pedomanViolations?: VioTypeParsed[];
  onChange: (items: PelanggaranSantriItem[]) => void;
  onOpenAddSantriModal: () => void;
}

const STATUS_LIST: StatusPelanggaran[] = ['Selesai', 'Dalam Pembinaan', 'Menunggu Sidang', 'Proses Takzir'];
const KATEGORI_LIST: KategoriPelanggaran[] = ['Ringan', 'Sedang', 'Berat'];

export const PelanggaranSantriSection: React.FC<Props> = ({
  pelanggaranList,
  santriDatabase,
  pedomanViolations = [],
  onChange,
  onOpenAddSantriModal
}) => {
  const { toast } = useToast();
  const [syncingIdx, setSyncingIdx] = useState<number | null>(null);

  // Search Modal State for Violations
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [targetItemIndex, setTargetItemIndex] = useState<number | null>(null);
  const [searchViolationQuery, setSearchViolationQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<'ALL' | 'Ringan' | 'Sedang' | 'Berat'>('ALL');

  // Combined searchable list of violations (from PedomanService or fallback template)
  const allSearchableViolations = useMemo(() => {
    if (pedomanViolations.length > 0) {
      return pedomanViolations.map((v) => {
        const pts = v.points || 5;
        const kat: KategoriPelanggaran = pts >= 25 ? 'Berat' : pts >= 10 ? 'Sedang' : 'Ringan';
        return {
          name: v.name,
          points: pts,
          category: kat,
          katLabel: v.kat || 'Umum',
          tindakan: pts >= 25 
            ? 'Sidang dewan disiplin & pemanggilan orang tua' 
            : pts >= 10 
            ? 'Penyitaan barang / takzir edukatif & pembinaan intensif' 
            : 'Teguran lisan & tugas pembiasaan ibadah'
        };
      });
    }
    return TEMPLATE_PELANGGARAN.map((t) => ({
      name: t.teks,
      points: t.kategori === 'Berat' ? 25 : t.kategori === 'Sedang' ? 10 : 5,
      category: t.kategori as KategoriPelanggaran,
      katLabel: t.kategori,
      tindakan: t.tindakan
    }));
  }, [pedomanViolations]);

  // Filtered violations inside the search modal
  const filteredViolations = useMemo(() => {
    const q = searchViolationQuery.toLowerCase().trim();
    return allSearchableViolations.filter((v) => {
      const matchQuery = !q || v.name.toLowerCase().includes(q) || v.katLabel.toLowerCase().includes(q);
      const matchCat = selectedCategoryFilter === 'ALL' || v.category === selectedCategoryFilter;
      return matchQuery && matchCat;
    });
  }, [allSearchableViolations, searchViolationQuery, selectedCategoryFilter]);

  const handleAddItem = () => {
    const newItem: PelanggaranSantriItem = {
      id: `plg-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      santriId: '',
      namaSantri: '',
      kelas: '',
      pelanggaran: '',
      points: 5,
      kategori: 'Ringan',
      tindakan: '',
      status: 'Dalam Pembinaan',
      tanggal: new Date().toISOString().split('T')[0]
    };
    onChange([...pelanggaranList, newItem]);
  };

  const handleRemoveItem = (index: number) => {
    const updated = pelanggaranList.filter((_, i) => i !== index);
    onChange(updated);
  };

  const handleUpdateItem = (index: number, updates: Partial<PelanggaranSantriItem>) => {
    const updated = pelanggaranList.map((item, i) =>
      i === index ? { ...item, ...updates } : item
    );
    onChange(updated);
  };

  const handleSelectSantri = (index: number, santri: Santri) => {
    handleUpdateItem(index, {
      santriId: santri.id,
      namaSantri: santri.nama,
      kelas: santri.kelas,
      asrama: santri.asrama
    });
  };

  const handlePickViolation = (v: typeof allSearchableViolations[0]) => {
    if (targetItemIndex === null) return;
    handleUpdateItem(targetItemIndex, {
      pelanggaran: v.name,
      points: v.points,
      kategori: v.category,
      tindakan: v.tindakan
    });
    setIsSearchModalOpen(false);
  };

  const handleSyncToPelanggaran = async (index: number, item: PelanggaranSantriItem) => {
    if (!item.namaSantri || !item.pelanggaran) {
      toast({
        title: 'Data belum lengkap',
        description: 'Mohon lengkapi Nama Santri dan Pelanggaran sebelum menyinkronkan.',
        variant: 'warning',
      });
      return;
    }
    setSyncingIdx(index);
    try {
      const docId = await LaporanMusyrifService.syncViolationToCentralDB(
        {
          id: item.id,
          nama: item.namaSantri,
          kelas: item.kelas,
          asrama: item.asrama || '',
          pelanggaran: item.pelanggaran,
          kategori: item.kategori || 'Ringan',
          tindakan: item.tindakan,
          status: item.status,
          tanggalPelanggaran: item.tanggal || new Date().toISOString().split('T')[0],
          points: item.points || 5,
        } as any,
        { name: 'Koordinator Musyrif' },
        { id: item.santriId, points: 0 }
      );
      handleUpdateItem(index, { syncedToPelanggaran: true, pelanggaranDocId: docId });
      toast({
        title: 'Berhasil disinkronkan',
        description: `Tersimpan ke database pelanggaran. ID: ${docId}`,
        variant: 'success',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal menyinkronkan',
        description: 'Periksa koneksi internet lalu coba lagi.',
        variant: 'destructive',
      });
    } finally {
      setSyncingIdx(null);
    }
  };

  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-4 sm:p-5 shadow-xs transition-all hover:shadow-md">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-border">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-xl bg-amber-500 text-white font-bold text-sm shadow-xs shadow-amber-500/30">
            2
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 leading-tight">
              Pelanggaran Santri
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Tercatat dari 7 Asrama • Terhubung Buku Pedoman & Poin
            </p>
          </div>
        </div>

        <button
          type="button"
          id="add-pelanggaran-btn"
          onClick={handleAddItem}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          Tambah Pelanggaran
        </button>
      </div>

      <div className="mt-4 space-y-4">
        {pelanggaranList.length === 0 ? (
          <div className="text-center py-7 px-4 border-2 border-dashed border-slate-200 dark:border-border rounded-2xl bg-slate-50/50 dark:bg-muted/50">
            <ShieldAlert className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Belum ada catatan pelanggaran santri</p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-sm mx-auto">
              Klik tombol di bawah untuk mencatat pelanggaran santri binaan asrama.
            </p>
            <button
              type="button"
              onClick={handleAddItem}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-xs font-bold rounded-xl hover:bg-emerald-800 transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Catat Pelanggaran Pertama
            </button>
          </div>
        ) : (
          pelanggaranList.map((item, idx) => (
            <div
              key={item.id}
              className="p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-border bg-slate-50/60 dark:bg-muted/50 relative space-y-3.5 hover:border-slate-300 transition-all shadow-xs"
            >
              {/* Header card: Index, Points, Category & Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-border">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-primary text-primary-foreground">
                    #{idx + 1}
                  </span>

                  {/* Point Badge */}
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200/80 dark:border-rose-800 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                    +{item.points || 5} Poin
                  </span>

                  {item.kategori && (
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-lg border ${
                        item.kategori === 'Ringan'
                          ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                          : item.kategori === 'Sedang'
                          ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-800 dark:text-orange-200 border-orange-200 dark:border-orange-800'
                          : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                      }`}
                    >
                      {item.kategori}
                    </span>
                  )}

                  {/* Sync status / button */}
                  {item.syncedToPelanggaran ? (
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-lg flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-emerald-700 dark:text-emerald-400" /> Tersinkron
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={syncingIdx === idx}
                      onClick={() => handleSyncToPelanggaran(idx, item)}
                      className="text-[11px] font-medium text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-800 px-2 py-0.5 rounded-lg flex items-center gap-1 transition-colors"
                      title="Sinkronkan ke /pelanggaran"
                    >
                      <RefreshCw className={`w-3 h-3 text-emerald-700 dark:text-emerald-400 ${syncingIdx === idx ? 'animate-spin' : ''}`} />
                      {syncingIdx === idx ? 'Menyinkronkan...' : 'Sinkron /pelanggaran'}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  id={`remove-pelanggaran-${idx}-btn`}
                  onClick={() => handleRemoveItem(idx)}
                  className="text-slate-600 dark:text-slate-300 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors ml-auto"
                  title="Hapus baris pelanggaran"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Grid: Nama Santri (7 Asrama) & Kelas/Asrama */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 flex items-center justify-between">
                    <span>Nama Santri: <span className="text-rose-500 dark:text-rose-400">*</span></span>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-normal">
                      (Santri 7 Asrama)
                    </span>
                  </label>
                  <SearchableSantriDropdown
                    id={`pelanggaran-santri-select-${idx}`}
                    santriList={santriDatabase}
                    selectedSantriId={item.santriId}
                    onSelect={(santri) => handleSelectSantri(idx, santri)}
                    onAddNewSantri={onOpenAddSantriModal}
                    placeholder="Pilih santri asrama..."
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Kelas & Asrama:
                  </label>
                  <input
                    type="text"
                    id={`pelanggaran-kelas-${idx}`}
                    value={item.asrama ? `${item.kelas} • ${item.asrama}` : item.kelas}
                    onChange={(e) => handleUpdateItem(idx, { kelas: e.target.value })}
                    placeholder="Kelas & Asrama"
                    className="w-full px-3 py-2 bg-white dark:bg-card border border-slate-300 dark:border-border rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Pelanggaran + Tombol Fitur Cari Pedoman Santri */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                    Bentuk Pelanggaran: <span className="text-rose-500 dark:text-rose-400">*</span>
                  </label>

                  {/* TOMBOL CARI PELANGGARAN BUKU PEDOMAN */}
                  <button
                    type="button"
                    onClick={() => {
                      setTargetItemIndex(idx);
                      setSearchViolationQuery('');
                      setSelectedCategoryFilter('ALL');
                      setIsSearchModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Cari di Buku Pedoman Santri
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-9">
                    <textarea
                      id={`pelanggaran-deskripsi-${idx}`}
                      rows={2}
                      value={item.pelanggaran}
                      onChange={(e) => handleUpdateItem(idx, { pelanggaran: e.target.value })}
                      placeholder="Klik tombol 'Cari di Buku Pedoman Santri' di atas atau ketik langsung di sini..."
                      className="w-full p-2.5 bg-white dark:bg-card border border-slate-300 dark:border-border rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  {/* Input Poin Pelanggaran */}
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Poin Pelanggaran:
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      id={`pelanggaran-points-${idx}`}
                      value={item.points || 5}
                      onChange={(e) => {
                        const pts = parseInt(e.target.value) || 0;
                        const kat: KategoriPelanggaran = pts >= 25 ? 'Berat' : pts >= 10 ? 'Sedang' : 'Ringan';
                        handleUpdateItem(idx, { points: pts, kategori: kat });
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-card border border-slate-300 dark:border-border rounded-xl text-sm font-bold text-rose-700 dark:text-rose-300 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Grid: Tindakan & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Tindakan / Takzir Edukatif: <span className="text-rose-500 dark:text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    id={`pelanggaran-tindakan-${idx}`}
                    value={item.tindakan}
                    onChange={(e) => handleUpdateItem(idx, { tindakan: e.target.value })}
                    placeholder="Contoh: Teguran lisan, dzikir pagi, pembinaan musyrif..."
                    className="w-full px-3 py-2 bg-white dark:bg-card border border-slate-300 dark:border-border rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Status Penanganan: <span className="text-rose-500 dark:text-rose-400">*</span>
                  </label>
                  <select
                    id={`pelanggaran-status-${idx}`}
                    value={item.status}
                    onChange={(e) => handleUpdateItem(idx, { status: e.target.value as StatusPelanggaran })}
                    className="w-full px-3 py-2 bg-white dark:bg-card border border-slate-300 dark:border-border rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {STATUS_LIST.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ── MODAL CARI PELANGGARAN BUKU PEDOMAN SANTRI ── */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-2xl bg-white dark:bg-card rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-border max-h-[88vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-5 duration-200">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-border bg-muted text-foreground flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground leading-tight">
                    Cari Pelanggaran Santri
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Buku Pedoman Santri Bab V • Poin Otomatis
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsSearchModalOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-background transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input & Category Filters */}
            <div className="p-4 border-b border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 space-y-3">
              <div className="relative flex items-center">
                <Search className="w-4 h-4 absolute left-3.5 text-slate-600 dark:text-slate-300 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={searchViolationQuery}
                  onChange={(e) => setSearchViolationQuery(e.target.value)}
                  placeholder="Ketik pelanggaran (misal: sholat, tidur, hp, kabur, rokok)..."
                  className="w-full pl-10 pr-9 py-2.5 text-sm bg-white dark:bg-card border border-slate-300 dark:border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 shadow-xs"
                />
                {searchViolationQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchViolationQuery('')}
                    className="absolute right-3 text-slate-600 dark:text-slate-300 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryFilter('ALL')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors shrink-0 ${
                    selectedCategoryFilter === 'ALL'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-white dark:bg-card border border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted'
                  }`}
                >
                  Semua ({allSearchableViolations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategoryFilter('Ringan')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors shrink-0 ${
                    selectedCategoryFilter === 'Ringan'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-white dark:bg-card border border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted'
                  }`}
                >
                  Ringan (&lt;10 Poin)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategoryFilter('Sedang')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors shrink-0 ${
                    selectedCategoryFilter === 'Sedang'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'bg-white dark:bg-card border border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted'
                  }`}
                >
                  Sedang (10-24 Poin)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategoryFilter('Berat')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-colors shrink-0 ${
                    selectedCategoryFilter === 'Berat'
                      ? 'bg-rose-700 text-white shadow-xs'
                      : 'bg-white dark:bg-card border border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted'
                  }`}
                >
                  Berat (&ge;25 Poin)
                </button>
              </div>
            </div>

            {/* List of Violations */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 divide-y divide-slate-100 dark:divide-border space-y-2">
              {filteredViolations.length === 0 ? (
                <div className="py-10 text-center text-slate-600 dark:text-slate-300 space-y-2">
                  <ShieldAlert className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Pelanggaran tidak ditemukan</p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">Coba gunakan kata kunci lain</p>
                </div>
              ) : (
                filteredViolations.map((v, vIdx) => (
                  <button
                    key={vIdx}
                    type="button"
                    onClick={() => handlePickViolation(v)}
                    className="w-full p-3 rounded-xl text-left bg-white dark:bg-card hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-border hover:border-emerald-300 transition-all flex items-center justify-between gap-3 group"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          v.category === 'Ringan'
                            ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                            : v.category === 'Sedang'
                            ? 'bg-orange-100 dark:bg-orange-950/40 text-orange-800 dark:text-orange-200'
                            : 'bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                        }`}>
                          +{v.points} Poin • {v.category}
                        </span>
                        {v.katLabel && (
                          <span className="text-[10px] text-slate-600 dark:text-slate-300">
                            ({v.katLabel})
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-50 group-hover:text-emerald-950">
                        {v.name}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                        Tindakan: {v.tindakan}
                      </p>
                    </div>

                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-muted group-hover:bg-emerald-600 group-hover:text-white transition-colors shrink-0 text-slate-600 dark:text-slate-300">
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 border-t border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 flex items-center justify-between">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Menampilkan {filteredViolations.length} jenis pelanggaran
              </span>
              <button
                type="button"
                onClick={() => setIsSearchModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 dark:bg-muted hover:bg-slate-300 dark:hover:bg-muted text-slate-800 dark:text-slate-100 rounded-lg text-xs font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
