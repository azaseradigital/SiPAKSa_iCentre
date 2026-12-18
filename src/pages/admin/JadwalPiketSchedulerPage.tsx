import React, { useState, useMemo } from 'react';
import { PiketSchedulerProvider, usePiketScheduler, opsiTahunAjaran, OPSI_SEMESTER, namaHariIni } from '@/hooks/usePiketScheduler';
import { useAuth } from '@/contexts/AuthContext';
import {
  CalendarDays, Users, MapPin, Settings2,
  LayoutDashboard, History, Presentation,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import PiketDashboard from '@/components/piket/PiketDashboard';
import PiketCalendar from '@/components/piket/PiketCalendar';
import PiketMasterData from '@/components/piket/PiketMasterData';
import PiketAuditLogTab from '@/components/piket/PiketAuditLogTab';
import PiketPapan from '@/components/piket/PiketPapan';

const TABS = [
  { id: 'calendar', label: 'Jadwal', icon: CalendarDays },
  { id: 'papan', label: 'Papan', icon: Presentation },
  { id: 'dashboard', label: 'Ringkas', icon: LayoutDashboard },
  { id: 'guru', label: 'Guru', icon: Users },
  { id: 'lokasi', label: 'Lokasi', icon: MapPin },
  { id: 'pengaturan', label: 'Shift', icon: Settings2 },
  { id: 'riwayat', label: 'Riwayat', icon: History },
];

function SchedulerShell() {
  const {
    loading, jadwals, jataLain, kesiapanHari,
    tahunAjaran, setTahunAjaran, semester, setSemester,
  } = usePiketScheduler();
  const [activeTab, setActiveTab] = useState('calendar');

  const hariIni = namaHariIni();
  const lubangHariIni = (kesiapanHari[hariIni]?.total ?? 0) - (kesiapanHari[hariIni]?.terisi ?? 0);
  /** Papan butuh 5 kartu melebar agar nama panjang tidak terpotong. */
  const lebar = activeTab === 'papan' ? 'max-w-[1700px]' : 'max-w-6xl';

  return (
    <div className="min-h-[100dvh] bg-[#f3f6f4] pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:pb-10">
      <header className="sticky top-0 z-30 bg-[#f3f6f4]/95 backdrop-blur-md border-b border-slate-200/70">
        <div className={`${lebar} mx-auto px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[1.35rem] sm:text-2xl font-black text-slate-900 tracking-tight leading-none">
                Piket Guru
              </h1>
              <p className="text-xs text-slate-500 mt-1 font-medium">
                {jadwals.length} penugasan · hari ini {hariIni}
                {lubangHariIni > 0 && (
                  <span className="text-amber-600 font-bold"> · {lubangHariIni} titik belum terisi</span>
                )}
              </p>
            </div>
          </div>

          {/* Pemilih periode — jadwal tersimpan per semester/tahun ajaran */}
          <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
            <select
              value={semester}
              onChange={e => setSemester(e.target.value)}
              aria-label="Semester"
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
            >
              {OPSI_SEMESTER.map(s => (
                <option key={s} value={s}>Semester {s}</option>
              ))}
            </select>
            <select
              value={tahunAjaran}
              onChange={e => setTahunAjaran(e.target.value)}
              aria-label="Tahun ajaran"
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
            >
              {opsiTahunAjaran().map(ta => (
                <option key={ta} value={ta}>TA {ta}</option>
              ))}
            </select>
            {jataLain > 0 && (
              <span className="h-9 inline-flex items-center px-2.5 rounded-xl bg-slate-100 text-[11px] font-bold text-slate-500">
                {jataLain} jadwal di periode lain
              </span>
            )}
          </div>

          <div className="hidden sm:flex mt-3 bg-white border border-slate-200 rounded-2xl p-1 gap-0.5 overflow-x-auto">
            {TABS.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className={`${lebar} mx-auto px-3 sm:px-4 py-3 sm:py-5`}>
        {loading ? (
          <div className="flex items-center justify-center h-56">
            <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
            >
              {activeTab === 'dashboard' && <PiketDashboard onTabChange={setActiveTab} />}
              {activeTab === 'calendar' && <PiketCalendar />}
              {activeTab === 'papan' && <PiketPapan />}
              {activeTab === 'guru' && <PiketMasterData type="guru" />}
              {activeTab === 'lokasi' && <PiketMasterData type="lokasi" />}
              {activeTab === 'pengaturan' && <PiketMasterData type="shift" />}
              {activeTab === 'riwayat' && <PiketAuditLogTab />}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-7 gap-0.5 px-1 pt-1.5 pb-1">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-colors ${
                  isActive ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                <span className={`w-9 h-7 flex items-center justify-center rounded-xl ${isActive ? 'bg-emerald-50' : ''}`}>
                  <Icon className="w-4 h-4" strokeWidth={isActive ? 2.5 : 2} />
                </span>
                <span className="text-[9px] font-bold leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function JadwalPiketSchedulerPage() {
  const { role, roles, position, positions } = useAuth();

  const isAllowed = useMemo(() => {
    const r = (role || '').toLowerCase().trim();
    const p = (position || '').toLowerCase().trim();
    const rList = (roles || []).map(item => (item || '').toLowerCase().trim());
    const pList = (positions || []).map(item => (item || '').toLowerCase().trim());

    if (r === 'ortu' || r === 'wali_santri' || p.includes('ortu') || p.includes('wali santri')) {
      return false;
    }

    const staffRoles = ['admin', 'super_admin', 'kesiswaan', 'kepala_sekolah', 'tu', 'admin_asrama', 'guru', 'guru_tahfidz', 'wali_kelas', 'musyrif', 'staf', 'staff'];

    if (staffRoles.includes(r)) return true;
    if (rList.some(item => staffRoles.includes(item) || item.includes('kesiswaan') || item.includes('guru'))) return true;
    if (p.length > 0 && !p.includes('pengguna') && !p.includes('user')) return true;
    if (pList.some(item => item.length > 0 && !item.includes('pengguna'))) return true;

    return false;
  }, [role, roles, position, positions]);

  if (!isAllowed) {
    return (
      <div className="px-4 py-12 text-center bg-white rounded-2xl m-3 shadow-sm border border-slate-100 max-w-xl mx-auto">
        <h2 className="text-lg font-bold text-slate-800">Akses Ditolak</h2>
        <p className="text-slate-500 mt-2 text-sm">Halaman ini khusus untuk Pengurus & Asatidzah.</p>
      </div>
    );
  }

  return (
    <PiketSchedulerProvider>
      <SchedulerShell />
    </PiketSchedulerProvider>
  );
}
