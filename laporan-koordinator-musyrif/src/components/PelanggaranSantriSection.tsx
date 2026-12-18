import React from 'react';
import { Santri, PelanggaranSantriItem, StatusPelanggaran, KategoriPelanggaran } from '../types';
import { SearchableSantriDropdown } from './SearchableSantriDropdown';
import { TEMPLATE_PELANGGARAN, DAFTAR_KELAS } from '../data/initialData';
import { Plus, Trash2, AlertTriangle, CheckCircle, Clock, ShieldAlert, Sparkles } from 'lucide-react';

interface Props {
  pelanggaranList: PelanggaranSantriItem[];
  santriDatabase: Santri[];
  onChange: (items: PelanggaranSantriItem[]) => void;
  onOpenAddSantriModal: () => void;
}

const STATUS_LIST: StatusPelanggaran[] = ['Selesai', 'Dalam Pembinaan', 'Menunggu Sidang', 'Proses Takzir'];
const KATEGORI_LIST: KategoriPelanggaran[] = ['Ringan', 'Sedang', 'Berat'];

export const PelanggaranSantriSection: React.FC<Props> = ({
  pelanggaranList,
  santriDatabase,
  onChange,
  onOpenAddSantriModal
}) => {
  const handleAddItem = () => {
    const newItem: PelanggaranSantriItem = {
      id: `plg-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      santriId: '',
      namaSantri: '',
      kelas: '',
      pelanggaran: '',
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
      kelas: santri.kelas
    });
  };

  const handleApplyTemplate = (index: number, template: typeof TEMPLATE_PELANGGARAN[0]) => {
    handleUpdateItem(index, {
      pelanggaran: template.teks,
      kategori: template.kategori as KategoriPelanggaran,
      tindakan: template.tindakan
    });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs transition-all hover:shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-amber-100 text-amber-900 font-bold text-sm">
            2
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Pelanggaran santri:</h2>
            <p className="text-xs text-slate-500">
              Pilih santri dari database (dropdown otomatis mengisi nama & kelas)
            </p>
          </div>
        </div>

        <button
          type="button"
          id="add-pelanggaran-btn"
          onClick={handleAddItem}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Catatan Pelanggaran
        </button>
      </div>

      <div className="mt-4 space-y-5">
        {pelanggaranList.length === 0 ? (
          <div className="text-center py-8 px-4 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <ShieldAlert className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">Belum ada catatan pelanggaran santri</p>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Klik tombol di bawah untuk mencatat pelanggaran santri. Nama dan kelas akan dipilih langsung dari database santri.
            </p>
            <button
              type="button"
              onClick={handleAddItem}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Catat Pelanggaran Pertama
            </button>
          </div>
        ) : (
          pelanggaranList.map((item, idx) => (
            <div
              key={item.id}
              className="p-4 rounded-xl border border-slate-200 bg-slate-50/40 relative space-y-3.5 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                    Santri #{idx + 1}
                  </span>
                  {item.kategori && (
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        item.kategori === 'Ringan'
                          ? 'bg-amber-100 text-amber-800'
                          : item.kategori === 'Sedang'
                          ? 'bg-orange-100 text-orange-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      Kategori: {item.kategori}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  id={`remove-pelanggaran-${idx}-btn`}
                  onClick={() => handleRemoveItem(idx)}
                  className="text-slate-400 hover:text-rose-600 p-1 rounded-md hover:bg-rose-50 transition-colors"
                  title="Hapus baris pelanggaran"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Grid 2 Columns: Nama & Kelas */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-7">
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <span className="text-emerald-700 font-bold">•</span> Nama Santri: <span className="text-rose-500">*</span>
                    <span className="text-[11px] font-normal text-emerald-600 ml-1">(Dropdown Database)</span>
                  </label>
                  <SearchableSantriDropdown
                    id={`pelanggaran-santri-select-${idx}`}
                    santriList={santriDatabase}
                    selectedSantriId={item.santriId}
                    onSelect={(santri) => handleSelectSantri(idx, santri)}
                    onAddNewSantri={onOpenAddSantriModal}
                    placeholder="Pilih santri dari database..."
                  />
                </div>

                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <span className="text-emerald-700 font-bold">•</span> Kelas: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id={`pelanggaran-kelas-${idx}`}
                    value={item.kelas}
                    onChange={(e) => handleUpdateItem(idx, { kelas: e.target.value })}
                    placeholder="Contoh: VII-A (MTs)"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Pelanggaran */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                    <span className="text-emerald-700 font-bold">•</span> Pelanggaran: <span className="text-rose-500">*</span>
                  </label>
                  
                  {/* Template selector pills */}
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-400 hidden sm:inline">Pilihan Cepat:</span>
                    <select
                      onChange={(e) => {
                        const tpl = TEMPLATE_PELANGGARAN[Number(e.target.value)];
                        if (tpl) handleApplyTemplate(idx, tpl);
                        e.target.value = '';
                      }}
                      className="text-[11px] bg-white border border-slate-200 text-slate-600 rounded px-1.5 py-0.5 focus:outline-none"
                      defaultValue=""
                    >
                      <option value="" disabled>Pilih contoh pelanggaran...</option>
                      {TEMPLATE_PELANGGARAN.map((t, tIdx) => (
                        <option key={tIdx} value={tIdx}>
                          {t.teks} ({t.kategori})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <textarea
                  id={`pelanggaran-deskripsi-${idx}`}
                  rows={2}
                  value={item.pelanggaran}
                  onChange={(e) => handleUpdateItem(idx, { pelanggaran: e.target.value })}
                  placeholder="Deskripsikan bentuk pelanggaran yang dilakukan santri..."
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* Grid 2 Columns: Tindakan & Status */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-7">
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <span className="text-emerald-700 font-bold">•</span> Tindakan / Takzir Edukatif: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id={`pelanggaran-tindakan-${idx}`}
                    value={item.tindakan}
                    onChange={(e) => handleUpdateItem(idx, { tindakan: e.target.value })}
                    placeholder="Contoh: Teguran lisan, dzikir pagi, pemanggilan wali..."
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <span className="text-emerald-700 font-bold">•</span> Status: <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id={`pelanggaran-status-${idx}`}
                    value={item.status}
                    onChange={(e) => handleUpdateItem(idx, { status: e.target.value as StatusPelanggaran })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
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
    </div>
  );
};
