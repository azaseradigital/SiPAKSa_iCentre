import React, { useState, useEffect } from 'react';
import { Trophy, Users, BookOpen, Star, TrendingUp, Award, Clock } from 'lucide-react';
import { useStudentData, stripTeacherPrefix } from '@/hooks/useStudentData';
import styles from './TahfidzDashboard.module.css';

const TahfidzDashboardPage = () => {
  const { students, loading } = useStudentData();
  const [stats, setStats] = useState({
    totalHalaqah: 0,
    totalSantri: 0,
    totalSetoran: 0,
    totalPoin: 0
  });
  const [topSantri, setTopSantri] = useState<any[]>([]);

  useEffect(() => {
    if (!loading && students) {
      const totalSantri = students.length;
      
      // Count unique halaqah
      const halaqahSet = new Set();
      let totalPoin = 0;
      students.forEach(s => {
        if (s.guruHalaqah) {
          const clean = stripTeacherPrefix(s.guruHalaqah).trim();
          if (clean && clean.toLowerCase() !== 'alif') halaqahSet.add(clean);
        }
        if (s.points) totalPoin += Number(s.points) || 0;
      });

      // Top 5 Ranking based on point (mock for now, or use real point if exists)
      const sorted = [...students]
        .sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0))
        .slice(0, 5);

      setStats({
        totalSantri,
        totalHalaqah: halaqahSet.size || 12,
        totalSetoran: students.filter(s => s.totalHafalan).length,
        totalPoin
      });
      setTopSantri(sorted);
    }
  }, [students, loading]);

  return (
    <div className={styles.screen}>
      {/* Header */}
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={() => window.history.back()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div className={styles.headerTitle}>
          <span className={styles.appTitle}>Monitor Tahfizh</span>
          <span className={styles.appSubtitle}>Dashboard Publik - Realtime</span>
        </div>
        <div className={styles.headerIcons}>
          <button className={styles.iconBtn} onClick={() => window.location.reload()}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 1 1 1.5 6.3"/></svg>
          </button>
        </div>
      </div>

      <div className={styles.body}>
        {loading ? (
          <div className="flex justify-center items-center h-40">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
          </div>
        ) : (
          <div className="space-y-6 pb-10">
            {/* Top Banner */}
            <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <BookOpen size={100} />
              </div>
              <div className="relative z-10">
                <h2 className="text-sm font-medium opacity-90 mb-1">Capaian Tahfizh</h2>
                <div className="flex items-center gap-3">
                  <Trophy className="text-yellow-300" size={28} />
                  <div>
                    <h3 className="text-2xl font-bold">Terus Bersemangat!</h3>
                    <p className="text-emerald-100 text-sm">Menuju Generasi Qur'ani yang Beradab</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
                <div className="bg-emerald-100 p-2.5 rounded-lg text-emerald-600">
                  <Users size={20} />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Santri</p>
                  <p className="text-lg font-bold text-slate-800">{stats.totalSantri}</p>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
                <div className="bg-indigo-100 p-2.5 rounded-lg text-indigo-600">
                  <BookOpen size={20} />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Halaqah</p>
                  <p className="text-lg font-bold text-slate-800">{stats.totalHalaqah}</p>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
                <div className="bg-blue-100 p-2.5 rounded-lg text-blue-600">
                  <Clock size={20} />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Data Aktif</p>
                  <p className="text-lg font-bold text-slate-800">{stats.totalSetoran}</p>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-100 flex items-center gap-3">
                <div className="bg-amber-100 p-2.5 rounded-lg text-amber-600">
                  <Star size={20} />
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Poin</p>
                  <p className="text-lg font-bold text-slate-800">{stats.totalPoin}</p>
                </div>
              </div>
            </div>

            {/* Ranking Section */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <TrendingUp size={18} className="text-emerald-600" />
                  Top Capaian Santri
                </h3>
                <span className="text-xs font-medium bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded-full">Realtime</span>
              </div>
              <div className="p-4 space-y-4">
                {topSantri.length > 0 ? (
                  topSantri.map((s, i) => (
                    <div key={i} className="flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                        i === 0 ? 'bg-yellow-100 text-yellow-700' : 
                        i === 1 ? 'bg-slate-200 text-slate-700' : 
                        i === 2 ? 'bg-orange-100 text-orange-700' :
                        'bg-slate-50 text-slate-400'
                      }`}>
                        {i + 1}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold text-slate-800 text-sm truncate max-w-[150px]">{s.nama}</h4>
                        <p className="text-[10px] text-slate-500 font-medium uppercase">{s.guruHalaqah || 'Halaqah'}</p>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-emerald-600 text-sm">
                          {s.totalHafalan || '0'} Juz
                        </div>
                        <div className="text-[9px] text-slate-400 font-bold">{s.points || '0'} POIN</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-4 text-slate-400 text-sm italic">
                    Belum ada data capaian...
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TahfidzDashboardPage;

