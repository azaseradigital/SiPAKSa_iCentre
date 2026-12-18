import React, { useState } from 'react';
import { Santri, StaffMusyrif, PeranStaff } from '../types';
import { DAFTAR_KELAS, DAFTAR_ASRAMA } from '../data/initialData';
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

  const handleDeleteSantri = (id: string) => {
    if (confirm('Yakin ingin menghapus data santri ini dari database?')) {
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

  const handleDeleteStaff = (id: string) => {
    if (confirm('Yakin ingin menghapus data staf/musyrif ini dari database?')) {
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
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              Kelola Master Database Pesantren
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Kelola daftar santri & daftar staf/musyrif yang terhubung otomatis ke dropdown laporan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center justify-between px-6 border-b border-slate-200 bg-slate-50/70">
          <div className="flex gap-2">
            <button
              type="button"
              id="tab-santri-btn"
              onClick={() => { setActiveTab('santri'); setSearchQuery(''); }}
              className={`py-3 px-4 text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors ${
                activeTab === 'santri'
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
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
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Daftar Staf & Musyrif ({staffList.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (confirm('Reset seluruh database santri & staf/musyrif ke data awal pesantren?')) {
                onResetFactory();
              }
            }}
            className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1 py-1 px-2 hover:bg-rose-50 rounded transition-colors"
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
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === 'santri' ? 'Cari nama, NIS, kelas, asrama...' : 'Cari nama staf, peran, tugas...'}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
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
                className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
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
                className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Staf / Musyrif Baru
              </button>
            )}
          </div>

          {/* TAB 1: SANTRI LIST */}
          {activeTab === 'santri' && (
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">NIS</th>
                    <th className="px-4 py-3">Nama Santri</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3">Asrama & Kamar</th>
                    <th className="px-4 py-3">Wali & Kontak</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredSantri.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Tidak ada data santri yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredSantri.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3 font-mono text-slate-500">{s.nis}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{s.nama}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                            {s.kelas}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">{s.asrama}</div>
                          <div className="text-[11px] text-slate-500">{s.kamar}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div>{s.waliNama || '-'}</div>
                          <div className="text-[11px] text-slate-400">{s.noHpWali || ''}</div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSantri(s);
                                setSantriForm(s);
                              }}
                              className="p-1 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                              title="Edit santri"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSantri(s.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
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
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-semibold uppercase tracking-wider border-b border-slate-200">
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
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredStaff.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Tidak ada data staf atau musyrif yang cocok.
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3 font-mono text-slate-500">{st.nip || '-'}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{st.nama}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full font-semibold ${
                            st.peran.includes('Musyrif')
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {st.peran}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{st.asramaBinaan || '-'}</td>
                        <td className="px-4 py-3 text-slate-500">{st.noHp || '-'}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            st.status === 'Aktif' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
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
                              className="p-1 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                              title="Edit staf"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStaff(st.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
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
            <div className="bg-white w-full max-w-md rounded-xl p-5 shadow-2xl border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  {editingSantri ? 'Edit Data Santri' : 'Tambah Santri Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => { setIsAddingSantri(false); setEditingSantri(null); }}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveSantri} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap Santri *</label>
                  <input
                    type="text"
                    required
                    value={santriForm.nama || ''}
                    onChange={(e) => setSantriForm({ ...santriForm, nama: e.target.value })}
                    placeholder="Contoh: Muhammad Haidar Ali"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">NIS Santri</label>
                    <input
                      type="text"
                      value={santriForm.nis || ''}
                      onChange={(e) => setSantriForm({ ...santriForm, nis: e.target.value })}
                      placeholder="Contoh: 202407001"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Kelas *</label>
                    <select
                      value={santriForm.kelas || DAFTAR_KELAS[0]}
                      onChange={(e) => setSantriForm({ ...santriForm, kelas: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      {DAFTAR_KELAS.map((k) => (
                        <option key={k} value={k}>{k}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Asrama</label>
                    <select
                      value={santriForm.asrama || DAFTAR_ASRAMA[0]}
                      onChange={(e) => setSantriForm({ ...santriForm, asrama: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      {DAFTAR_ASRAMA.map((a) => (
                        <option key={a} value={a}>{a}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Kamar</label>
                    <input
                      type="text"
                      value={santriForm.kamar || ''}
                      onChange={(e) => setSantriForm({ ...santriForm, kamar: e.target.value })}
                      placeholder="Contoh: Kamar 101"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nama Wali</label>
                    <input
                      type="text"
                      value={santriForm.waliNama || ''}
                      onChange={(e) => setSantriForm({ ...santriForm, waliNama: e.target.value })}
                      placeholder="Nama orang tua/wali"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">No. HP Wali</label>
                    <input
                      type="text"
                      value={santriForm.noHpWali || ''}
                      onChange={(e) => setSantriForm({ ...santriForm, noHpWali: e.target.value })}
                      placeholder="081234567xxx"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => { setIsAddingSantri(false); setEditingSantri(null); }}
                    className="px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50"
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
            <div className="bg-white w-full max-w-md rounded-xl p-5 shadow-2xl border border-slate-200">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  {editingStaff ? 'Edit Data Staf / Musyrif' : 'Tambah Staf / Musyrif Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => { setIsAddingStaff(false); setEditingStaff(null); }}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveStaff} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap & Gelar *</label>
                  <input
                    type="text"
                    required
                    value={staffForm.nama || ''}
                    onChange={(e) => setStaffForm({ ...staffForm, nama: e.target.value })}
                    placeholder="Contoh: Ust. Ahmad Fauzi, S.Pd.I"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Peran / Jabatan *</label>
                    <select
                      value={staffForm.peran || 'Musyrif Asrama'}
                      onChange={(e) => setStaffForm({ ...staffForm, peran: e.target.value as PeranStaff })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      {PERAN_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">NIP / Kode Staf</label>
                    <input
                      type="text"
                      value={staffForm.nip || ''}
                      onChange={(e) => setStaffForm({ ...staffForm, nip: e.target.value })}
                      placeholder="Contoh: 1988021001"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Asrama Binaan / Tugas Spesifik</label>
                  <input
                    type="text"
                    value={staffForm.asramaBinaan || ''}
                    onChange={(e) => setStaffForm({ ...staffForm, asramaBinaan: e.target.value })}
                    placeholder="Contoh: Asrama Al-Fatih Lantai 1 / Biro Keamanan"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">No. WhatsApp / HP</label>
                    <input
                      type="text"
                      value={staffForm.noHp || ''}
                      onChange={(e) => setStaffForm({ ...staffForm, noHp: e.target.value })}
                      placeholder="081234567xxx"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Status Keaktifan</label>
                    <select
                      value={staffForm.status || 'Aktif'}
                      onChange={(e) => setStaffForm({ ...staffForm, status: e.target.value as any })}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Cuti">Cuti</option>
                      <option value="Nonaktif">Nonaktif</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => { setIsAddingStaff(false); setEditingStaff(null); }}
                    className="px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50"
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
