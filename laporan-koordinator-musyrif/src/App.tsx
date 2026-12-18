import React, { useState, useEffect } from 'react';
import { 
  Santri, 
  StaffMusyrif, 
  LaporanMusyrif, 
  PelanggaranSantriItem, 
  MusyrifAttendance 
} from './types';
import { 
  getStoredSantri, 
  saveStoredSantri, 
  getStoredStaffMusyrif, 
  saveStoredStaffMusyrif, 
  getStoredLaporan, 
  saveStoredLaporan, 
  resetToFactoryData 
} from './utils/storage';
import { formatLaporanToText, copyToClipboard } from './utils/formatter';
import { DAFTAR_ASRAMA } from './data/initialData';

import { StaffMusyrifDropdown } from './components/StaffMusyrifDropdown';
import { KehadiranMusyrifSection } from './components/KehadiranMusyrifSection';
import { PelanggaranSantriSection } from './components/PelanggaranSantriSection';
import { SantriPerhatianSection } from './components/SantriPerhatianSection';
import { MasalahAsramaSection } from './components/MasalahAsramaSection';
import { EvaluasiMusyrifSection } from './components/EvaluasiMusyrifSection';
import { RekomendasiSection } from './components/RekomendasiSection';
import { ReportPreview } from './components/ReportPreview';
import { DatabaseManagerModal } from './components/DatabaseManagerModal';
import { HistoryReportsModal } from './components/HistoryReportsModal';

import { 
  FileText, 
  Database, 
  History, 
  Copy, 
  Check, 
  Share2, 
  Printer, 
  Save, 
  PlusCircle, 
  Columns, 
  Eye, 
  CheckCircle2, 
  BookOpen, 
  Calendar,
  Building,
  ShieldAlert
} from 'lucide-react';

export default function App() {
  // State for master databases
  const [santriList, setSantriList] = useState<Santri[]>(() => getStoredSantri());
  const [staffList, setStaffList] = useState<StaffMusyrif[]>(() => getStoredStaffMusyrif());
  const [savedLaporanList, setSavedLaporanList] = useState<LaporanMusyrif[]>(() => getStoredLaporan());

  // Current active report being edited
  const [currentLaporan, setCurrentLaporan] = useState<LaporanMusyrif>(() => {
    const list = getStoredLaporan();
    if (list.length > 0) return list[0];
    return {
      id: `lap-${Date.now()}`,
      periode: 'Pekan Ke-3 September 2026',
      tanggal: new Date().toISOString().split('T')[0],
      koordinatorId: 'sm-1',
      namaKoordinator: 'Ust. Ahmad Fauzi, S.Pd.I',
      asramaGedung: 'Asrama Al-Fatih & Salahuddin',
      kehadiranMusyrifTeks: 'Semua musyrif hadir lengkap sesuai jadwal ronda dan piket.',
      kehadiranMusyrifDetail: [],
      pelanggaranSantri: [],
      santriPerhatianKhususTeks: '',
      santriPerhatianKhususItems: [],
      masalahAsrama: '',
      evaluasiMusyrifTeks: '',
      evaluasiMusyrifItems: [],
      rekomendasi: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  });

  // UI state
  const [showDbModal, setShowDbModal] = useState(false);
  const [dbModalInitialTab, setDbModalInitialTab] = useState<'santri' | 'staff'>('santri');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showSplitPreview, setShowSplitPreview] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedWA, setCopiedWA] = useState(false);

  // Sync state changes to storage
  const handleUpdateSantriList = (updated: Santri[]) => {
    setSantriList(updated);
    saveStoredSantri(updated);
    showToast('Database Santri berhasil diperbarui');
  };

  const handleUpdateStaffList = (updated: StaffMusyrif[]) => {
    setStaffList(updated);
    saveStoredStaffMusyrif(updated);
    showToast('Database Staf & Musyrif berhasil diperbarui');
  };

  const handleResetFactory = () => {
    resetToFactoryData();
    setSantriList(getStoredSantri());
    setStaffList(getStoredStaffMusyrif());
    setSavedLaporanList(getStoredLaporan());
    showToast('Database berhasil direset ke data awal');
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleSaveLaporan = () => {
    const updated = { ...currentLaporan, updatedAt: new Date().toISOString() };
    setCurrentLaporan(updated);

    const existingIdx = savedLaporanList.findIndex((l) => l.id === updated.id);
    let newList: LaporanMusyrif[];
    if (existingIdx >= 0) {
      newList = savedLaporanList.map((l, i) => (i === existingIdx ? updated : l));
    } else {
      newList = [updated, ...savedLaporanList];
    }
    setSavedLaporanList(newList);
    saveStoredLaporan(newList);
    showToast('Laporan berhasil disimpan ke arsip!');
  };

  const handleNewLaporan = () => {
    if (confirm('Mulai laporan musyrif baru? Perubahan pada laporan saat ini akan disimpan lebih dulu.')) {
      handleSaveLaporan();
      const defaultCoordinator = staffList.find((s) => s.peran === 'Koordinator Musyrif') || staffList[0];
      const newLap: LaporanMusyrif = {
        id: `lap-${Date.now()}`,
        periode: `Pekan ${new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}`,
        tanggal: new Date().toISOString().split('T')[0],
        koordinatorId: defaultCoordinator ? defaultCoordinator.id : '',
        namaKoordinator: defaultCoordinator ? defaultCoordinator.nama : '',
        asramaGedung: DAFTAR_ASRAMA[0],
        kehadiranMusyrifTeks: 'Semua musyrif hadir lengkap sesuai jadwal piket.',
        kehadiranMusyrifDetail: staffList.map((st) => ({
          staffId: st.id,
          nama: st.nama,
          peran: st.peran,
          status: 'Hadir',
          keterangan: ''
        })),
        pelanggaranSantri: [],
        santriPerhatianKhususTeks: '',
        santriPerhatianKhususItems: [],
        masalahAsrama: '',
        evaluasiMusyrifTeks: '',
        evaluasiMusyrifItems: [],
        rekomendasi: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      setCurrentLaporan(newLap);
      showToast('Form laporan baru siap diisi');
    }
  };

  const handleCopyWhatsApp = async () => {
    const text = formatLaporanToText(currentLaporan, true);
    const success = await copyToClipboard(text);
    if (success) {
      setCopiedWA(true);
      showToast('Format teks WhatsApp berhasil disalin!');
      setTimeout(() => setCopiedWA(false), 2500);
    }
  };

  const handleShareWhatsApp = () => {
    const text = formatLaporanToText(currentLaporan, true);
    const encoded = encodeURIComponent(text);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  return (
    <div className="min-h-screen bg-slate-100/90 text-slate-800 flex flex-col font-sans selection:bg-emerald-100 selection:text-emerald-900">
      
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-900/30">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white leading-tight">
                  Laporan Koordinator Musyrif
                </h1>
                <span className="hidden md:inline text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-900/80 text-emerald-300 border border-emerald-700/50">
                  Pesantren
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Sistem Pencatatan Pelanggaran Santri, Evaluasi, & Kehadiran Musyrif
              </p>
            </div>
          </div>

          {/* Quick Navigation & Database buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="nav-db-btn"
              onClick={() => {
                setDbModalInitialTab('santri');
                setShowDbModal(true);
              }}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border border-slate-700"
              title="Kelola Master Database Santri & Staf"
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Database:</span>
              <span className="bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded text-[11px] font-bold border border-emerald-800/60">
                {santriList.length} Santri
              </span>
            </button>

            <button
              type="button"
              id="nav-history-btn"
              onClick={() => setShowHistoryModal(true)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border border-slate-700"
              title="Buka Riwayat Laporan"
            >
              <History className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Arsip</span>
              <span className="bg-amber-950 text-amber-300 px-1.5 py-0.5 rounded text-[11px] font-bold border border-amber-800/60">
                {savedLaporanList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowSplitPreview(!showSplitPreview)}
              className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 bg-emerald-800/60 hover:bg-emerald-700 text-emerald-100 rounded-lg text-xs font-semibold transition-colors border border-emerald-700/60"
              title="Toggle Split Preview Samping"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>{showSplitPreview ? 'Tutup Pratinjau' : 'Split Pratinjau'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="lg:hidden p-2 bg-emerald-700 text-white rounded-lg hover:bg-emerald-600 transition-colors"
              title="Lihat Pratinjau Dokumen"
            >
              <Eye className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        
        {/* Top Control Ribbon */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Laporan Aktif:
            </span>
            <span className="text-xs font-semibold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
              {currentLaporan.periode || 'Periode Belum Diatur'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="quick-new-laporan-btn"
              onClick={handleNewLaporan}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5 text-slate-600" />
              Laporan Baru
            </button>

            <button
              type="button"
              id="quick-save-laporan-btn"
              onClick={handleSaveLaporan}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Save className="w-3.5 h-3.5" />
              Simpan Laporan
            </button>

            <button
              type="button"
              id="quick-copy-wa-btn"
              onClick={handleCopyWhatsApp}
              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
            >
              {copiedWA ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedWA ? 'Format WA Tersalin!' : 'Salin Teks WA'}
            </button>

            <button
              type="button"
              id="quick-share-wa-btn"
              onClick={handleShareWhatsApp}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
              title="Buka langsung WhatsApp Web / App"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kirim ke WA</span>
            </button>
          </div>
        </div>

        {/* Layout: Single column or Split with live document preview */}
        <div className={`grid gap-6 ${showSplitPreview ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
          
          {/* Left Column: Form Editor */}
          <div className={showSplitPreview ? 'lg:col-span-7 space-y-5' : 'max-w-4xl mx-auto w-full space-y-5'}>
            
            {/* Form Header Info: Periode, Koordinator, Tanggal, Asrama */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  Informasi Periode & Koordinator Musyrif
                </h2>
                <span className="text-[11px] text-slate-400 font-mono">Form Isian Utama</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Periode */}
                <div className="sm:col-span-6">
                  <label htmlFor="periode-input" className="block text-xs font-semibold text-slate-700 mb-1">
                    Periode Laporan: <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="periode-input"
                    value={currentLaporan.periode}
                    onChange={(e) => setCurrentLaporan({ ...currentLaporan, periode: e.target.value })}
                    placeholder="Contoh: Pekan Ke-3 September 2026 / 15-21 Sep 2026"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  />
                </div>

                {/* Tanggal */}
                <div className="sm:col-span-6">
                  <label htmlFor="tanggal-input" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Pembuatan:
                  </label>
                  <input
                    type="date"
                    id="tanggal-input"
                    value={currentLaporan.tanggal}
                    onChange={(e) => setCurrentLaporan({ ...currentLaporan, tanggal: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  />
                </div>

                {/* Koordinator Musyrif (Dropdown dari database staf & musyrif) */}
                <div className="sm:col-span-7">
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                    <span>
                      Koordinator Musyrif Pelapor: <span className="text-rose-500">*</span>
                    </span>
                    <span className="text-[11px] text-emerald-600 font-normal">
                      (Daftar Staf & Musyrif)
                    </span>
                  </label>
                  <StaffMusyrifDropdown
                    id="koordinator-staff-dropdown"
                    staffList={staffList}
                    selectedStaffId={currentLaporan.koordinatorId}
                    onSelect={(staff) => {
                      setCurrentLaporan({
                        ...currentLaporan,
                        koordinatorId: staff.id,
                        namaKoordinator: staff.nama
                      });
                    }}
                    onAddNewStaff={() => {
                      setDbModalInitialTab('staff');
                      setShowDbModal(true);
                    }}
                    placeholder="Pilih koordinator musyrif dari database..."
                  />
                </div>

                {/* Asrama / Gedung */}
                <div className="sm:col-span-5">
                  <label htmlFor="asrama-select" className="block text-xs font-semibold text-slate-700 mb-1">
                    Asrama / Gedung Binaan:
                  </label>
                  <select
                    id="asrama-select"
                    value={currentLaporan.asramaGedung}
                    onChange={(e) => setCurrentLaporan({ ...currentLaporan, asramaGedung: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-emerald-500 focus:bg-white transition-colors"
                  >
                    {DAFTAR_ASRAMA.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 1. Kehadiran Musyrif */}
            <KehadiranMusyrifSection
              kehadiranText={currentLaporan.kehadiranMusyrifTeks}
              kehadiranDetail={currentLaporan.kehadiranMusyrifDetail}
              staffList={staffList}
              onTextChange={(text) => setCurrentLaporan({ ...currentLaporan, kehadiranMusyrifTeks: text })}
              onDetailChange={(detail) => setCurrentLaporan({ ...currentLaporan, kehadiranMusyrifDetail: detail })}
            />

            {/* 2. Pelanggaran Santri (Dropdown dari database santri) */}
            <PelanggaranSantriSection
              pelanggaranList={currentLaporan.pelanggaranSantri}
              santriDatabase={santriList}
              onChange={(list) => setCurrentLaporan({ ...currentLaporan, pelanggaranSantri: list })}
              onOpenAddSantriModal={() => {
                setDbModalInitialTab('santri');
                setShowDbModal(true);
              }}
            />

            {/* 3. Santri yang perlu perhatian khusus */}
            <SantriPerhatianSection
              textValue={currentLaporan.santriPerhatianKhususTeks}
              santriDatabase={santriList}
              onTextChange={(text) => setCurrentLaporan({ ...currentLaporan, santriPerhatianKhususTeks: text })}
              onOpenAddSantriModal={() => {
                setDbModalInitialTab('santri');
                setShowDbModal(true);
              }}
            />

            {/* 4. Masalah asrama */}
            <MasalahAsramaSection
              textValue={currentLaporan.masalahAsrama}
              onTextChange={(text) => setCurrentLaporan({ ...currentLaporan, masalahAsrama: text })}
            />

            {/* 5. Evaluasi musyrif (Ambil dari daftar staf & musyrif) */}
            <EvaluasiMusyrifSection
              textValue={currentLaporan.evaluasiMusyrifTeks}
              staffList={staffList}
              onTextChange={(text) => setCurrentLaporan({ ...currentLaporan, evaluasiMusyrifTeks: text })}
              onOpenAddStaffModal={() => {
                setDbModalInitialTab('staff');
                setShowDbModal(true);
              }}
            />

            {/* 6. Rekomendasi */}
            <RekomendasiSection
              textValue={currentLaporan.rekomendasi}
              onTextChange={(text) => setCurrentLaporan({ ...currentLaporan, rekomendasi: text })}
            />

            {/* Bottom Actions card */}
            <div className="bg-slate-900 rounded-xl p-5 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
              <div>
                <h3 className="font-bold text-sm text-emerald-400">Laporan Selesai Dibuat?</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Simpan arsip laporan atau langsung salin teks berformat rapi untuk WhatsApp Koordinator.
                </p>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  id="bottom-save-btn"
                  onClick={handleSaveLaporan}
                  className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-md"
                >
                  <Save className="w-3.5 h-3.5" />
                  Simpan Laporan
                </button>

                <button
                  type="button"
                  id="bottom-copy-wa-btn"
                  onClick={handleCopyWhatsApp}
                  className="flex-1 sm:flex-none px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 border border-slate-700"
                >
                  {copiedWA ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  Salin WA
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Split Preview Pane (Wide screens) */}
          {showSplitPreview && (
            <div className="hidden lg:block lg:col-span-5 sticky top-20 h-[calc(100vh-6rem)] overflow-y-auto">
              <ReportPreview laporan={currentLaporan} isModal={false} />
            </div>
          )}
        </div>
      </main>

      {/* Modal: Full Preview Modal for Mobile / Popout */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-3xl">
            <ReportPreview
              laporan={currentLaporan}
              isModal={true}
              onClose={() => setShowPreviewModal(false)}
            />
          </div>
        </div>
      )}

      {/* Modal: Master Database Manager (Santri & Staf/Musyrif) */}
      {showDbModal && (
        <DatabaseManagerModal
          santriList={santriList}
          staffList={staffList}
          onUpdateSantriList={handleUpdateSantriList}
          onUpdateStaffList={handleUpdateStaffList}
          onResetFactory={handleResetFactory}
          onClose={() => setShowDbModal(false)}
          initialTab={dbModalInitialTab}
        />
      )}

      {/* Modal: History / Saved Reports */}
      {showHistoryModal && (
        <HistoryReportsModal
          laporanList={savedLaporanList}
          onLoadLaporan={(lap) => {
            setCurrentLaporan(lap);
            showToast(`Laporan periode "${lap.periode}" berhasil dimuat`);
          }}
          onDeleteLaporan={(id) => {
            const updated = savedLaporanList.filter((l) => l.id !== id);
            setSavedLaporanList(updated);
            saveStoredLaporan(updated);
            showToast('Laporan berhasil dihapus');
          }}
          onClose={() => setShowHistoryModal(false)}
        />
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-800 flex items-center gap-2.5 text-xs font-semibold animate-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
