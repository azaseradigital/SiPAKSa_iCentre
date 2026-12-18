import React, { useState } from 'react';
import { Santri, StaffMusyrif, PeranStaff } from '../types';
import { DAFTAR_KELAS, DAFTAR_ASRAMA } from '../data/initialData';
import { useConfirm } from '@/components/layout';
import { 
  Users, 
  ShieldCheck, 
  Plus, 
  Search, 
  Trash2, 
  Edit, 
  X, 
  Check, 
  RotateCcw, 
  GraduationCap, 
  Building, 
  Phone,
  UserPlus
} from 'lucide-react';

interface Props {
  santriList: Santri[];
  staffList: StaffMusyrif[];
  onUpdateSantriList: (list: Santri[]) => void;
  onUpdateStaffList: (list: StaffMusyrif[]) => void;
  onResetFactory: () => void;
  onClose: () => void;
  initialTab?: 'santri' | 'staff';
}

const PERAN_OPTIONS: PeranStaff[] = [
  'Koordinator Musyrif',
  'Musyrif Asrama',
  'Staf Pengasuhan',
  'Staf Keamanan',
  'Staf Kesiswaan',
  'Musyrifah Asrama'
];

export const DatabaseManagerModal: React.FC<Props> = ({
  santriList,
  staffList,
  onUpdateSantriList,
  onUpdateStaffList,
  onResetFactory,
  onClose,
  initialTab = 'santri'
}) => {
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState<'santri' | 'staff'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals for editing / adding
  const [editingSantri, setEditingSantri] = useState<Santri | null>(null);
  const [isAddingSantri, setIsAddingSantri] = useState(false);
  const [santriForm, setSantriForm] = useState<Partial<Santri>>({
    nis: '',
    nama: '',
    kelas: DAFTAR_KELAS[0],
    asrama: DAFTAR_ASRAMA[0],
    kamar: 'Kamar 101',
    waliNama: '',
    noHpWali: ''
  });

  const [editingStaff, setEditingStaff] = useState<StaffMusyrif | null>(null);
  const [isAddingStaff, setIsAddingStaff] = useState(false);
  const [staffForm, setStaffForm] = useState<Partial<StaffMusyrif>>({
    nip: '',
    nama: '',
    peran: 'Musyrif Asrama',
    asramaBinaan: DAFTAR_ASRAMA[0],
    noHp: '',
    status: 'Aktif'
  });

  // Santri handlers
  const handleSaveSantri = (e: React.FormEvent) => {
    e.preventDefault();
    if (!santriForm.nama || !santriForm.kelas) return;

    if (editingSantri) {
      const updated = santriList.map((s) =>
        s.id === editingSantri.id ? ({ ...s, ...santriForm } as Santri) : s
      );
      onUpdateSantriList(updated);
      setEditingSantri(null);
    } else {
      const newSantri: Santri = {
        id: `st-${Date.now()}`,
        nis: santriForm.nis || `2024${Math.floor(1000 + Math.random() * 9000)}`,
        nama: santriForm.nama!,
        kelas: santriForm.kelas || DAFTAR_KELAS[0],
        asrama: santriForm.asrama || DAFTAR_ASRAMA[0],
        kamar: santriForm.kamar || 'Kamar 101',
        waliNama: santriForm.waliNama,
        noHpWali: santriForm.noHpWali
      };
      onUpdateSantriList([newSantri, ...santriList]);
      setIsAddingSantri(false);
    }
  };

  const handleDeleteSantri = async (id: string) => {
    const okHapus = await confirm({
      title: 'Hapus data santri ini?',
      description: 'Data santri akan dihapus dari database.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (okHapus) {
      onUpdateSantriList(santriList.filter((s) => s.id !== id));
    }
  };

  // Staff handlers
  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.nama || !staffForm.peran) return;

    if (editingStaff) {
      const updated = staffList.map((st) =>
        st.id === editingStaff.id ? ({ ...st, ...staffForm } as StaffMusyrif) : st
      );
      onUpdateStaffList(updated);
      setEditingStaff(null);
    } else {
      const newStaff: StaffMusyrif = {
        id: `sm-${Date.now()}`,
        nip: staffForm.nip || `199${Math.floor(100000 + Math.random() * 900000)}`,
        nama: staffForm.nama!,
        peran: staffForm.peran as PeranStaff,
        asramaBinaan: staffForm.asramaBinaan || 'Pengasuhan Santri',
        noHp: staffForm.noHp || '',
        status: staffForm.status || 'Aktif'
      };
      onUpdateStaffList([newStaff, ...staffList]);
      setIsAddingStaff(false);
    }
  };

  const handleDeleteStaff = async (id: string) => {
    const okHapus = await confirm({
      title: 'Hapus data staf/musyrif ini?',
      description: 'Data staf akan dihapus dari database.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (okHapus) {
      onUpdateStaffList(staffList.filter((s) => s.id !== id));
    }
  };

  const filteredSantri = santriList.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.nama.toLowerCase().includes(q) ||
      s.kelas.toLowerCase().includes(q) ||
      s.asrama.toLowerCase().includes(q) ||
      s.nis.toLowerCase().includes(q)
    );
  });

  const filteredStaff = staffList.filter((st) => {
    const q = searchQuery.toLowerCase();
    return (
      st.nama.toLowerCase().includes(q) ||
      st.peran.toLowerCase().includes(q) ||
      (st.asramaBinaan && st.asramaBinaan.toLowerCase().includes(q))
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white dark:bg-card rounded-2xl shadow-2xl border border-slate-200 dark:border-border overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 bg-muted text-foreground flex items-center justify-between border-b border-border">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              Kelola Master Database Pesantren
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Kelola daftar santri & daftar staf/musyrif yang terhubung otomatis ke dropdown laporan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-background transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center justify-between px-6 border-b border-slate-200 dark:border-border bg-slate-50/70 dark:bg-muted/50">
          <div className="flex gap-2">
            <button
              type="button"
              id="tab-santri-btn"
              onClick={() => { setActiveTab('santri'); setSearchQuery(''); }}
              className={`py-3 px-4 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
                activeTab === 'santri'
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-300'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-800'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Daftar Santri ({santriList.length})
            </button>

            <button
              type="button"
              id="tab-staff-btn"
              onClick={() => { setActiveTab('staff'); setSearchQuery(''); }}
              className={`py-3 px-4 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
                activeTab === 'staff'
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-300'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Daftar Staf & Musyrif ({staffList.length})
            </button>
          </div>

          <button
            type="button"
            onClick={async () => {
              const okReset = await confirm({
                title: 'Reset data default?',
                description: 'Seluruh database santri & staf/musyrif akan dikembalikan ke data awal pesantren.',
                confirmLabel: 'Reset',
                tone: 'danger',
              });
              if (okReset) {
                onResetFactory();
              }
            }}
            className="text-xs text-slate-600 dark:text-slate-300 hover:text-rose-600 flex items-center gap-1 py-1 px-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
            title="Reset data ke default"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data Default
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {/* Search bar & Add button */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-600 dark:text-slate-300" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === 'santri' ? 'Cari nama, NIS, kelas, asrama...' : 'Cari nama staf, peran, tugas...'}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-muted/50 border border-slate-200 dark:border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
            </div>

            {activeTab === 'santri' ? (
              <button
                type="button"
                id="btn-add-santri"
                onClick={() => {
                  setSantriForm({
                    nis: `2024${Math.floor(1000 + Math.random() * 9000)}`,
                    nama: '',
                    kelas: DAFTAR_KELAS[0],
                    asrama: DAFTAR_ASRAMA[0],
                    kamar: 'Kamar 101',
                    waliNama: '',
                    noHpWali: ''
                  });
                  setIsAddingSantri(true);
                }}
                className="w-full sm:w-auto px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Tambah Santri Baru
              </button>
            ) : (
              <button
                type="button"
                id="btn-add-staff"
                onClick={() => {
                  setStaffForm({
                    nip: `199${Math.floor(100000 + Math.random() * 900000)}`,
                    nama: '',
                    peran: 'Musyrif Asrama',
                    asramaBinaan: DAFTAR_ASRAMA[0],
                    noHp: '',
                    status: 'Aktif'
                  });
                  setIsAddingStaff(true);
                }}
                className="w-full sm:w-auto px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Staf / Musyrif Baru
              </button>
            )}
          </div>

          {/* TAB 1: SANTRI LIST */}
          {activeTab === 'santri' && (
            <div className="border border-slate-200 dark:border-border rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-muted text-slate-700 dark:text-slate-200 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-border">
                  <tr>
                    <th className="px-4 py-3">NIS</th>
                    <th className="px-4 py-3">Nama Santri</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3">Asrama & Kamar</th>
                    <th className="px-4 py-3">Wali & Kontak</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-border text-slate-700 dark:text-slate-200">
                  {filteredSantri.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-600 dark:text-slate-300">
                        Tidak ada data santri yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredSantri.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-muted/50 transition-colors">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">{s.nis}</td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-50">{s.nama}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-muted text-slate-700 dark:text-slate-200 font-medium">
                            {s.kelas}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800 dark:text-slate-100">{s.asrama}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">{s.kamar}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div>{s.waliNama || '-'}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">{s.noHpWali || ''}</div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSantri(s);
                                setSantriForm(s);
                              }}
                              className="p-1 text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition-colors"
                              title="Edit santri"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSantri(s.id)}
                              className="p-1 text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                              title="Hapus santri"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: STAFF & MUSYRIF LIST */}
          {activeTab === 'staff' && (
            <div className="border border-slate-200 dark:border-border rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 dark:bg-muted text-slate-700 dark:text-slate-200 font-semibold uppercase tracking-wider border-b border-slate-200 dark:border-border">
                  <tr>
                    <th className="px-4 py-3">NIP / ID</th>
                    <th className="px-4 py-3">Nama Lengkap</th>
                    <th className="px-4 py-3">Jabatan / Peran</th>
                    <th className="px-4 py-3">Asrama Binaan / Tugas</th>
                    <th className="px-4 py-3">No. HP</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-border text-slate-700 dark:text-slate-200">
                  {filteredStaff.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-600 dark:text-slate-300">
                        Tidak ada data staf atau musyrif yang cocok.
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/80 dark:hover:bg-muted/50 transition-colors">
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">{st.nip || '-'}</td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-50">{st.nama}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full font-semibold ${
                            st.peran.includes('Musyrif')
                              ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                              : 'bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200'
                          }`}>
                            {st.peran}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{st.asramaBinaan || '-'}</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{st.noHp || '-'}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            st.status === 'Aktif' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300'
                          }`}>
                            {st.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStaff(st);
                                setStaffForm(st);
                              }}
                              className="p-1 text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded transition-colors"
                              title="Edit staf"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStaff(st.id)}
                              className="p-1 text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                              title="Hapus staf"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal Sub-form: Add/Edit Santri */}
        {(isAddingSantri || editingSantri) && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-card w-full max-w-md rounded-xl p-5 shadow-2xl border border-slate-200 dark:border-border">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-border">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {editingSantri ? 'Edit Data Santri' : 'Tambah Santri Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => { setIsAddingSantri(false); setEditingSantri(null); }}
                  className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveSantri} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Nama Lengkap Santri *</label>
                  <input
                    type="text"
                    required
                    value={santriForm.nama || ''}
                    onChange={(e) => setSantriForm({ ...santriForm, nama: e.target.value })}
                    placeholder="Contoh: Muhammad Haidar Ali"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">NIS Santri</label>
                    <input
                      type="text"
                      value={santriForm.nis || ''}
                      onChange={(e) => setSantriForm({ ...santriForm, nis: e.target.value })}
                      placeholder="Contoh: 202407001"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Kelas *</label>
                    <select
                      value={santriForm.kelas || DAFTAR_KELAS[0]}
                      onChange={(e) => setSantriForm({ ...santriForm, kelas: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      {DAFTAR_KELAS.map((k) => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Asrama</label>
                    <select
                      value={santriForm.asrama || DAFTAR_ASRAMA[0]}
                      onChange={(e) => setSantriForm({ ...santriForm, asrama: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      {DAFTAR_ASRAMA.map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Kamar</label>
                    <input
                      type="text"
                      value={santriForm.kamar || ''}
                      onChange={(e) => setSantriForm({ ...santriForm, kamar: e.target.value })}
                      placeholder="Contoh: Kamar 101"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Nama Wali</label>
                    <input
                      type="text"
                      value={santriForm.waliNama || ''}
                      onChange={(e) => setSantriForm({ ...santriForm, waliNama: e.target.value })}
                      placeholder="Nama orang tua/wali"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">No. HP Wali</label>
                    <input
                      type="text"
                      value={santriForm.noHpWali || ''}
                      onChange={(e) => setSantriForm({ ...santriForm, noHpWali: e.target.value })}
                      placeholder="081234567xxx"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-border flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => { setIsAddingSantri(false); setEditingSantri(null); }}
                    className="px-3 py-1.5 border border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-muted/50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700"
                  >
                    Simpan Santri
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Sub-form: Add/Edit Staff/Musyrif */}
        {(isAddingStaff || editingStaff) && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
            <div className="bg-white dark:bg-card w-full max-w-md rounded-xl p-5 shadow-2xl border border-slate-200 dark:border-border">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-border">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {editingStaff ? 'Edit Data Staf / Musyrif' : 'Tambah Staf / Musyrif Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => { setIsAddingStaff(false); setEditingStaff(null); }}
                  className="p-1 text-slate-600 dark:text-slate-300 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveStaff} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Nama Lengkap & Gelar *</label>
                  <input
                    type="text"
                    required
                    value={staffForm.nama || ''}
                    onChange={(e) => setStaffForm({ ...staffForm, nama: e.target.value })}
                    placeholder="Contoh: Ust. Ahmad Fauzi, S.Pd.I"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Peran / Jabatan *</label>
                    <select
                      value={staffForm.peran || 'Musyrif Asrama'}
                      onChange={(e) => setStaffForm({ ...staffForm, peran: e.target.value as PeranStaff })}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      {PERAN_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">NIP / Kode Staf</label>
                    <input
                      type="text"
                      value={staffForm.nip || ''}
                      onChange={(e) => setStaffForm({ ...staffForm, nip: e.target.value })}
                      placeholder="Contoh: 1988021001"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Asrama Binaan / Tugas Spesifik</label>
                  <input
                    type="text"
                    value={staffForm.asramaBinaan || ''}
                    onChange={(e) => setStaffForm({ ...staffForm, asramaBinaan: e.target.value })}
                    placeholder="Contoh: Asrama Al-Fatih Lantai 1 / Biro Keamanan"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">No. WhatsApp / HP</label>
                    <input
                      type="text"
                      value={staffForm.noHp || ''}
                      onChange={(e) => setStaffForm({ ...staffForm, noHp: e.target.value })}
                      placeholder="081234567xxx"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Status Keaktifan</label>
                    <select
                      value={staffForm.status || 'Aktif'}
                      onChange={(e) => setStaffForm({ ...staffForm, status: e.target.value as any })}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-border rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Cuti">Cuti</option>
                      <option value="Nonaktif">Nonaktif</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-border flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => { setIsAddingStaff(false); setEditingStaff(null); }}
                    className="px-3 py-1.5 border border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-muted/50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 text-white font-semibold rounded-lg hover:bg-emerald-700"
                  >
                    Simpan Staf / Musyrif
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
