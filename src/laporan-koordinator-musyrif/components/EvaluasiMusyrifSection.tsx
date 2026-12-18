import React, { useState } from 'react';
import { StaffMusyrif } from '../types';
import { StaffMusyrifDropdown } from './StaffMusyrifDropdown';
import { TEMPLATE_EVALUASI_MUSYRIF } from '../data/initialData';
import { UserCheck, Plus, Sparkles } from 'lucide-react';

interface Props {
  textValue: string;
  staffList: StaffMusyrif[];
  onTextChange: (text: string) => void;
  onOpenAddStaffModal: () => void;
}

const EVALUATION_ASPECTS = [
  'Kedisiplinan & Piket Subuh',
  'Pengawasan Ketertiban Kamar',
  'Pendampingan Halaqah Tahfidz',
  'Komunikasi dengan Santri & Wali',
  'Kesiapsiagaan Ronda Malam'
];

export const EvaluasiMusyrifSection: React.FC<Props> = ({
  textValue,
  staffList,
  onTextChange,
  onOpenAddStaffModal
}) => {
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [aspek, setAspek] = useState(EVALUATION_ASPECTS[0]);
  const [catatan, setCatatan] = useState('');
  const [showHelper, setShowHelper] = useState(false);

  const handleAddMusyrifEvaluation = () => {
    const staff = staffList.find((s) => s.id === selectedStaffId);
    const asramaLabel = staff.asramaBinaan ? (staff.asramaBinaan.startsWith('Asrama') ? staff.asramaBinaan : `Asrama ${staff.asramaBinaan}`) : staff.peran;
    const newEntry = `• ${staff.nama} (${asramaLabel}): [${aspek}] ${catatan.trim() || 'Melaksanakan tugas dengan baik dan disiplin.'}`;
    const updated = textValue.trim() ? `${textValue.trim()}\n${newEntry}` : newEntry;
    onTextChange(updated);

    // reset
    setSelectedStaffId('');
    setCatatan('');
  };

  const handleAddTemplate = (tpl: string) => {
    const updated = textValue.trim() ? `${textValue.trim()}\n- ${tpl}` : `- ${tpl}`;
    onTextChange(updated);
  };

  return (
    <div className="bg-card rounded-xl border border-border p-5 shadow-xs transition-all hover:shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex items-center gap-2.5">
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 font-bold text-sm">
            5
          </span>
          <div>
            <h2 className="text-lg font-bold text-foreground">Evaluasi musyrif:</h2>
            <p className="text-xs text-muted-foreground">
              Evaluasi kinerja, kedisiplinan piket, dan pendampingan musyrif (ambil dari daftar staf/musyrif)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowHelper(!showHelper)}
          className="text-xs font-medium px-3 py-1.5 rounded-lg border border-border text-foreground bg-muted/50 hover:bg-muted flex items-center gap-1.5 transition-colors self-start sm:self-auto"
        >
          <UserCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          {showHelper ? 'Tutup Pilihan Musyrif' : '+ Evaluasi Musyrif Spesifik'}
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {showHelper && (
          <div className="p-3.5 bg-indigo-50/60 dark:bg-indigo-500/10 rounded-xl border border-indigo-100 dark:border-indigo-500/20 space-y-3 animate-in fade-in duration-150">
            <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              Pilih Musyrif dari Database Staf & Berikan Catatan Evaluasi
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6">
                <StaffMusyrifDropdown
                  staffList={staffList}
                  selectedStaffId={selectedStaffId}
                  onSelect={(s) => setSelectedStaffId(s.id)}
                  onAddNewStaff={onOpenAddStaffModal}
                  placeholder="Pilih musyrif dari daftar staf..."
                />
              </div>

              <div className="sm:col-span-6">
                <select
                  value={aspek}
                  onChange={(e) => setAspek(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-indigo-500"
                >
                  {EVALUATION_ASPECTS.map((a) => (
                    <option key={a} value={a}>
                      {a}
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
                placeholder="Catatan evaluasi kinerja, dedikasi, atau hal yang perlu ditingkatkan..."
                className="flex-1 px-3 py-1.5 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                disabled={!selectedStaffId}
                onClick={handleAddMusyrifEvaluation}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Sisipkan Evaluasi
              </button>
            </div>
          </div>
        )}

        {/* Quick chips */}
        <div>
          <div className="flex items-center gap-1.5 mb-1.5 text-xs text-muted-foreground">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Pilihan Cepat Evaluasi Musyrif (Klik untuk menambahkan):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATE_EVALUASI_MUSYRIF.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAddTemplate(item)}
                className="text-[11px] text-left px-2.5 py-1 bg-muted hover:bg-indigo-50 dark:hover:bg-indigo-500/10 hover:text-indigo-700 dark:hover:text-indigo-300 hover:border-indigo-200 dark:hover:border-indigo-500/30 border border-border rounded-lg text-foreground transition-colors"
              >
                + {item.length > 55 ? item.substring(0, 52) + '...' : item}
              </button>
            ))}
          </div>
        </div>

        <div>
          <textarea
            id="evaluasi-musyrif-text"
            rows={3}
            value={textValue}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Tuliskan evaluasi kinerja kedisiplinan dan koordinasi musyrif..."
            className="w-full p-3 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors"
          />
        </div>
      </div>
    </div>
  );
};
