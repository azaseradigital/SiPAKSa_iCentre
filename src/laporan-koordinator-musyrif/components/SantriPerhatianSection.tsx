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
    <div className="bg-card rounded-xl border border-border p-5 shadow-xs transition-all hover:shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 font-bold text-sm">
            3
          </span>
          <div>
            <h2 className="text-lg font-bold text-foreground">Santri yang perlu perhatian khusus:</h2>
            <p className="text-xs text-muted-foreground">Santri sakit di UKS, kendala hafalan, atau butuh konseling khusus</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowHelper(!showHelper)}
          className="text-xs font-medium px-3 py-1.5 rounded-lg border border-border text-foreground bg-muted/50 hover:bg-muted flex items-center gap-1.5 transition-colors self-start sm:self-auto"
        >
          <HeartPulse className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          {showHelper ? 'Tutup Pilihan Santri' : '+ Ambil dari Database Santri'}
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {showHelper && (
          <div className="p-3.5 bg-rose-50/60 dark:bg-rose-500/10 rounded-xl border border-rose-100 dark:border-rose-500/20 space-y-3 animate-in fade-in duration-150">
            <span className="text-xs font-bold text-rose-900 dark:text-rose-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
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
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-rose-500"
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
                className="flex-1 px-3 py-1.5 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-rose-500"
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
            className="w-full p-3 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-colors"
          />
        </div>
      </div>
    </div>
  );
};
