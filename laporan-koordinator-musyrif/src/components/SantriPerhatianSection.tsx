import React, { useState } from 'react';
import { Santri } from '../types';
import { SearchableSantriDropdown } from './SearchableSantriDropdown';
import { HeartPulse, Plus, Sparkles, Check } from 'lucide-react';

interface Props {
  textValue: string;
  santriDatabase: Santri[];
  onTextChange: (text: string) => void;
  onOpenAddSantriModal: () => void;
}

const CONCERN_CATEGORIES = [
  'Kesehatan / Sakit (UKS)',
  'Hafalan / Tahfidz Menurun',
  'Homesick / Adaptasi Asrama',
  'Perubahan Perilaku / Pendiam',
  'Kedisiplinan Shalat Berjamaah'
];

export const SantriPerhatianSection: React.FC<Props> = ({
  textValue,
  santriDatabase,
  onTextChange,
  onOpenAddSantriModal
}) => {
  const [selectedSantriId, setSelectedSantriId] = useState('');
  const [selectedKategori, setSelectedKategori] = useState(CONCERN_CATEGORIES[0]);
  const [catatan, setCatatan] = useState('');
  const [showHelper, setShowHelper] = useState(false);

  const handleAddConcern = () => {
    const santri = santriDatabase.find((s) => s.id === selectedSantriId);
    if (!santri) return;

    const newEntry = `• ${santri.nama} (${santri.kelas}): [${selectedKategori}] ${catatan.trim() || 'Perlu pemantauan berkala oleh musyrif kamar.'}`;
    const updated = textValue.trim() ? `${textValue.trim()}\n${newEntry}` : newEntry;
    onTextChange(updated);

    // reset helper
    setSelectedSantriId('');
    setCatatan('');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs transition-all hover:shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-rose-100 text-rose-800 font-bold text-sm">
            3
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Santri yang perlu perhatian khusus:</h2>
            <p className="text-xs text-slate-500">Santri sakit di UKS, kendala hafalan, atau butuh konseling khusus</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowHelper(!showHelper)}
          className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 bg-slate-50 hover:bg-slate-100 flex items-center gap-1.5 transition-colors self-start sm:self-auto"
        >
          <HeartPulse className="w-3.5 h-3.5 text-rose-600" />
          {showHelper ? 'Tutup Pilihan Santri' : '+ Ambil dari Database Santri'}
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {showHelper && (
          <div className="p-3.5 bg-rose-50/60 rounded-xl border border-rose-100 space-y-3 animate-in fade-in duration-150">
            <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-rose-600" />
              Pilih Santri dari Database & Sisipkan Catatan
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6">
                <SearchableSantriDropdown
                  santriList={santriDatabase}
                  selectedSantriId={selectedSantriId}
                  onSelect={(s) => setSelectedSantriId(s.id)}
                  onAddNewSantri={onOpenAddSantriModal}
                  placeholder="Pilih santri dari database..."
                />
              </div>

              <div className="sm:col-span-6">
                <select
                  value={selectedKategori}
                  onChange={(e) => setSelectedKategori(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-rose-500"
                >
                  {CONCERN_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Keterangan kondisi (misal: Demam hari ke-2, sudah minum obat di UKS)..."
                className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-rose-500"
              />
              <button
                type="button"
                disabled={!selectedSantriId}
                onClick={handleAddConcern}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Sisipkan ke Laporan
              </button>
            </div>
          </div>
        )}

        <div>
          <textarea
            id="santri-perhatian-khusus-text"
            rows={3}
            value={textValue}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Tuliskan nama santri dan alasan perlunya perhatian khusus..."
            className="w-full p-3 text-sm text-slate-800 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-colors"
          />
        </div>
      </div>
    </div>
  );
};
