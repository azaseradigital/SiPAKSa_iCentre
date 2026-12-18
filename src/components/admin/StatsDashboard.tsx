import React, { useState, useEffect, useMemo } from 'react';
import { 
  Trophy, 
  TrendingUp, 
  Users, 
  AlertCircle, 
  Calendar,
  ChevronRight,
  Filter,
  BarChart3,
  PieChart,
  UserCheck,
  UserX
} from 'lucide-react';
import { isStudentActive } from '@/utils/studentUtils';
import { 
  G, 
  GL, 
  BG, 
  BORDER, 
  TEXT, 
  MUTED, 
  OK, 
  DANGER, 
  A,
  cardStyle
} from '@/utils/monicaShared';
// Ringkasan muroqobah dibaca dari collection D1 `piketData` (id '{tanggal}/violations')
// lewat rtdbShim; onValue menjadi polling sehingga tampilan tetap ter-update.
import { ref, onValue } from '@/services/d1/rtdbShim';
import { getStudents } from '@/services/globalStudentCache';

interface StatsDashboardProps {
  onNavigateTab?: (tab: string) => void;
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({ onNavigateTab }) => {
  const [loading, setLoading] = useState(true);
  const [allViolations, setAllViolations] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [timeRange, setTimeRange] = useState<'all' | 'month' | 'week'>('all');

  useEffect(() => {
    setLoading(true);
    // 1. Get Active Students (Cloudflare D1)
    getStudents().then(list => {
      setStudents(list.filter(s => isStudentActive(s as any)) as any[]);
    });

    // 2. Subscribe to ALL Piket Data (collection D1 `piketData`, polling)
    const piketRef = ref(null, 'piketData');
    const unsub = onValue(piketRef, (snap) => {
       if (snap.exists()) {
          const data = snap.val();
          const combined: any[] = [];
          Object.keys(data).forEach(date => {
             const dayVios = data[date]?.violations;
             if (dayVios && Array.isArray(dayVios)) {
                dayVios.forEach(v => combined.push({ ...v, date }));
             }
          });
          setAllViolations(combined);
       }
       setLoading(false);
    });

    return () => unsub();
  }, []);

  const stats = useMemo(() => {
    const studentStats: Record<string, { points: number, count: number, name: string, kelas: string }> = {};
    
    // Initialize all students with 0 points
    students.forEach(s => {
       studentStats[s.nama || s.name] = { 
          points: 0, 
          count: 0, 
          name: s.nama || s.name || "Anonim", 
          kelas: s.kelas || "Tdk_Diketahui" 
       };
    });

    // Filter by timeRange
    const now = new Date();
    const filtered = allViolations.filter(v => {
       if (timeRange === 'all') return true;
       const vDate = new Date(v.date);
       if (timeRange === 'month') return vDate.getMonth() === now.getMonth() && vDate.getFullYear() === now.getFullYear();
       if (timeRange === 'week') {
          const weekAgo = new Date();
          weekAgo.setDate(now.getDate() - 7);
          return vDate >= weekAgo;
       }
       return true;
    });

    // Aggregate
    filtered.forEach(v => {
       const key = v.name;
       if (!studentStats[key]) {
          studentStats[key] = { points: 0, count: 0, name: key, kelas: v.kelas || "-" };
       }
       studentStats[key].points += Number(v.points || 0);
       studentStats[key].count += 1;
    });

    const entries = Object.values(studentStats);
    const violators = entries.filter(e => e.points > 0).sort((a,b) => b.points - a.points);
    const disciplined = entries.filter(e => e.points === 0).sort((a,b) => a.name.localeCompare(b.name));

    const totalPoints = filtered.reduce((s, v) => s + Number(v.points || 0), 0);
    const catCounts = {
       ringan: filtered.filter(v => v.kat === 'ringan').length,
       sedang: filtered.filter(v => v.kat === 'sedang').length,
       berat: filtered.filter(v => v.kat === 'berat').length,
    };

    return { violators, disciplined, totalPoints, catCounts, totalLogs: filtered.length };
  }, [allViolations, students, timeRange]);

  if (loading) return (
    <div className="p-20 text-center">
       <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
       <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Menganalisis Data...</p>
    </div>
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Time Filter */}
      <div className="flex justify-center">
         <div className="bg-gray-100/50 p-1 rounded-2xl border border-gray-100 flex gap-1">
            {[
              { id: 'all', label: 'Semua Waktu' },
              { id: 'month', label: 'Bulan Ini' },
              { id: 'week', label: '7 Hari Terakhir' }
            ].map(r => (
              <button 
                key={r.id} 
                onClick={() => setTimeRange(r.id as any)}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${timeRange === r.id ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-400'}`}
              >
                {r.label}
              </button>
            ))}
         </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
         <StatCard label="Total Poin" value={stats.totalPoints} icon={<AlertCircle className="text-rose-500" />} />
         <StatCard label="Total Laporan" value={stats.totalLogs} icon={<TrendingUp className="text-emerald-500" />} />
         <StatCard label="Santri Bermasalah" value={stats.violators.length} icon={<UserX className="text-rose-500" />} />
         <StatCard label="Santri Teladan" value={stats.disciplined.length} icon={<UserCheck className="text-emerald-500" />} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
         {/* Top Violators */}
         <div className="space-y-4">
            <div className="flex items-center justify-between px-2">
               <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                  <span className="w-1.5 h-6 bg-rose-500 rounded-full" /> Top 10 Pelanggaran
               </h3>
               <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full uppercase">Poin Tertinggi</span>
            </div>
            <div className="bg-white rounded-[2.5rem] border border-gray-100 shadow-sm overflow-hidden">
               <div className="divide-y divide-gray-50">
                  {stats.violators.slice(0, 10).map((v, i) => (
                    <div key={v.name} className="p-5 flex items-center justify-between hover:bg-rose-50/10 transition-colors">
                       <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-xs ${i === 0 ? 'bg-rose-500 text-white shadow-lg shadow-rose-200' : 'bg-gray-50 text-gray-400'}`}>
                             {i + 1}
                          </div>
                          <div>
                             <div className="text-sm font-black text-gray-800 uppercase leading-tight">{v.name}</div>
                             <div className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter mt-0.5">{v.kelas} · {v.count} lapor</div>
                          </div>
                       </div>
                       <div className="text-right">
                          <div className="text-lg font-black text-rose-600 leading-none">{v.points}</div>
                          <div className="text-[8px] font-black text-rose-300 uppercase mt-0.5">POIN</div>
                       </div>
                    </div>
                  ))}
               </div>
            </div>
         </div>

         {/* Distribution & Teladan */}
         <div className="space-y-8">
            <div className="space-y-4">
               <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest flex items-center gap-2 px-2">
                  <span className="w-1.5 h-6 bg-emerald-500 rounded-full" /> Distribusi Kategori
               </h3>
               <div className="bg-white rounded-[2.5rem] p-6 border border-gray-100 shadow-sm space-y-5">
                  <DistRow label="Ringan" count={stats.catCounts.ringan} total={stats.totalLogs} color="bg-emerald-400" />
                  <DistRow label="Sedang" count={stats.catCounts.sedang} total={stats.totalLogs} color="bg-amber-400" />
                  <DistRow label="Berat" count={stats.catCounts.berat} total={stats.totalLogs} color="bg-rose-500" />
               </div>
            </div>

            <div className="space-y-4">
               <div className="flex items-center justify-between px-2">
                  <h3 className="text-xs font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                     <span className="w-1.5 h-6 bg-blue-500 rounded-full" /> Santri Teladan Terpilih
                  </h3>
                  <Trophy size={18} className="text-amber-500" />
               </div>
               <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[2.5rem] p-6 text-white shadow-xl shadow-blue-900/10">
                  <div className="grid grid-cols-2 gap-3">
                     {stats.disciplined.slice(0, 6).map((s, i) => (
                       <div key={s.name} className="bg-white/10 backdrop-blur-md rounded-2xl p-3 flex items-center gap-3 border border-white/10 hover:bg-white/20 transition-all cursor-default">
                          <div className="w-7 h-7 bg-white/20 rounded-xl flex items-center justify-center text-[10px] font-black">{i+1}</div>
                          <div className="min-w-0">
                             <div className="text-[10px] font-black uppercase truncate">{s.name}</div>
                             <div className="text-[8px] font-bold text-white/60 uppercase">{s.kelas}</div>
                          </div>
                       </div>
                     ))}
                  </div>
                  <p className="text-[9px] text-blue-100/50 font-medium text-center mt-5 uppercase tracking-widest italic">Tingkatkan terus kedisiplinan antum!</p>
               </div>
            </div>
         </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon }: any) {
  return (
    <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
       <div className="flex items-center justify-between mb-3">
          <div className="w-8 h-8 rounded-xl bg-gray-50 flex items-center justify-center">{icon}</div>
          <ChevronRight size={14} className="text-gray-300" />
       </div>
       <div className="text-2xl font-black text-gray-900 leading-none">{value}</div>
       <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest mt-2">{label}</div>
    </div>
  );
}

function DistRow({ label, count, total, color }: any) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="space-y-1.5">
       <div className="flex justify-between items-end">
          <span className="text-[10px] font-black text-gray-500 uppercase">{label}</span>
          <span className="text-[10px] font-black text-gray-900">{count} Kasus</span>
       </div>
       <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div className={`h-full ${color} transition-all duration-1000`} style={{ width: `${pct}%` }} />
       </div>
    </div>
  );
}

export default StatsDashboard;
