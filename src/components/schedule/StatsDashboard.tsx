import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertCircle, CheckCircle2, Users, BookOpen, School, TrendingUp, Clock } from 'lucide-react';
import type { SlotJadwal, JadwalGuru, JadwalMapel, JadwalKelas, AlokasiMapel, ScheduleStats, ScheduleConflict } from '@/lib/scheduler/types';
import { KATEGORI_COLORS } from '@/lib/scheduler/types';

interface StatsDashboardProps {
  slots: SlotJadwal[];
  guru: JadwalGuru[];
  mapel: JadwalMapel[];
  kelas: JadwalKelas[];
  alokasi: AlokasiMapel[];
  conflicts: ScheduleConflict[];
  stats: ScheduleStats;
}

const COLORS_PIE = ['#3b82f6', '#22c55e', '#a855f7', '#f59e0b', '#f97316', '#06b6d4'];

const StatsDashboard: React.FC<StatsDashboardProps> = ({
  slots, guru, mapel, kelas, alokasi, conflicts, stats
}) => {
  // ── Beban mengajar guru (bar chart) ─────────────────────────────────
  const guruLoadData = useMemo(() => {
    return guru
      .map(g => ({
        name: g.nama.split(' ').slice(0, 2).join(' '),
        jpTerisi: stats.teacherLoad[g.id] || 0,
        jpMax: g.maksimalJamMinggu,
        persen: Math.round(((stats.teacherLoad[g.id] || 0) / g.maksimalJamMinggu) * 100),
      }))
      .filter(g => g.jpTerisi > 0)
      .sort((a, b) => b.jpTerisi - a.jpTerisi)
      .slice(0, 10);
  }, [guru, stats.teacherLoad]);

  // ── Distribusi mapel per kategori (pie chart) ────────────────────────
  const kategoriData = useMemo(() => {
    const counts: Record<string, number> = {};
    slots.forEach(s => {
      const m = mapel.find(m => m.id === s.mapelId);
      if (m) counts[m.kategori] = (counts[m.kategori] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [slots, mapel]);

  // ── JP per hari ──────────────────────────────────────────────────────
  const hariData = useMemo(() => {
    const counts: Record<string, number> = {};
    slots.forEach(s => {
      counts[s.hari] = (counts[s.hari] || 0) + 1;
    });
    const order = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    return order.filter(h => counts[h]).map(h => ({ hari: h.substring(0, 3), jp: counts[h] || 0 }));
  }, [slots]);

  const errorCount = conflicts.filter(c => c.severity === 'error').length;
  const warnCount = conflicts.filter(c => c.severity === 'warning').length;

  return (
    <div className="space-y-4">
      {/* ── KPI Cards ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiCard
          icon={<School className="w-5 h-5 text-blue-500" />}
          label="Total Kelas"
          value={kelas.length}
          sub="kelas aktif"
          color="blue"
        />
        <KpiCard
          icon={<Users className="w-5 h-5 text-violet-500" />}
          label="Total Guru"
          value={guru.filter(g => g.status === 'aktif').length}
          sub="guru aktif"
          color="violet"
        />
        <KpiCard
          icon={<BookOpen className="w-5 h-5 text-green-500" />}
          label="Slot Terisi"
          value={`${stats.completionRate}%`}
          sub={`${stats.filledSlots} dari ${stats.totalSlots}`}
          color="green"
        />
        <KpiCard
          icon={errorCount > 0 ? <AlertCircle className="w-5 h-5 text-red-500" /> : <CheckCircle2 className="w-5 h-5 text-green-500" />}
          label="Konflik"
          value={errorCount}
          sub={`${warnCount} peringatan`}
          color={errorCount > 0 ? 'red' : 'green'}
        />
      </div>

      {/* ── Completion Progress ────────────────────────────────────── */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Kelengkapan Jadwal</span>
            <span className="text-sm font-bold text-primary">{stats.completionRate}%</span>
          </div>
          <Progress value={stats.completionRate} className="h-3" />
          <div className="flex justify-between mt-1 text-xs text-muted-foreground">
            <span>{stats.filledSlots} slot terisi</span>
            <span>{stats.emptySlots} slot kosong</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* ── Beban Guru ──────────────────────────────────────────── */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              Beban Mengajar Guru (Top 10)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {guruLoadData.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground text-sm">Belum ada data</div>
            ) : (
              <div className="space-y-2">
                {guruLoadData.map((g, i) => (
                  <div key={i} className="space-y-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium truncate max-w-[150px]" title={g.name}>{g.name}</span>
                      <span className="text-muted-foreground flex-shrink-0 ml-2">
                        <span className={g.jpTerisi > g.jpMax ? 'text-red-500 font-bold' : ''}>{g.jpTerisi}</span>
                        /{g.jpMax} JP
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all ${g.persen > 100 ? 'bg-red-500' : g.persen > 80 ? 'bg-amber-500' : 'bg-blue-500'}`}
                        style={{ width: `${Math.min(g.persen, 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Distribusi JP per Hari ───────────────────────────────── */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-violet-500" />
              Distribusi JP per Hari
            </CardTitle>
          </CardHeader>
          <CardContent>
            {hariData.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground text-sm">Belum ada jadwal</div>
            ) : (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={hariData} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="hari" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid hsl(var(--border))' }}
                    formatter={(v) => [`${v} JP`, 'Jumlah JP']}
                  />
                  <Bar dataKey="jp" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Kategori Mapel Pie ──────────────────────────────────────── */}
      {kategoriData.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-green-500" />
              Distribusi Kategori Mapel
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={kategoriData}
                  cx="50%"
                  cy="50%"
                  outerRadius={75}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                  fontSize={10}
                >
                  {kategoriData.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={(KATEGORI_COLORS as any)[entry.name] || COLORS_PIE[index % COLORS_PIE.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => [`${v} slot`, 'Jumlah JP']} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* ── Conflict Summary ────────────────────────────────────────── */}
      {conflicts.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-500" />
              Ringkasan Konflik ({conflicts.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {conflicts.map((c, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-2 p-2 rounded-lg text-xs ${
                    c.severity === 'error'
                      ? 'bg-red-50 border border-red-200 text-red-800 dark:bg-red-950/20 dark:border-red-900 dark:text-red-300'
                      : 'bg-amber-50 border border-amber-200 text-amber-800 dark:bg-amber-950/20 dark:border-amber-900 dark:text-amber-300'
                  }`}
                >
                  <AlertCircle className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${c.severity === 'error' ? 'text-red-500' : 'text-amber-500'}`} />
                  <div>
                    <p>{c.message}</p>
                    {c.suggestion && <p className="text-muted-foreground mt-0.5">💡 {c.suggestion}</p>}
                  </div>
                  <Badge variant="outline" className="ml-auto text-[9px] flex-shrink-0">
                    {c.type}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

// ── KPI Card helper ─────────────────────────────────────────────────────
const KpiCard = ({ icon, label, value, sub, color }: {
  icon: React.ReactNode; label: string; value: string | number; sub: string; color: string;
}) => {
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900',
    violet: 'bg-violet-50 dark:bg-violet-950/20 border-violet-200 dark:border-violet-900',
    green: 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900',
    red: 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900',
  };
  return (
    <div className={`rounded-xl border p-3 ${colorMap[color] || colorMap.blue}`}>
      <div className="flex items-center justify-between mb-1">
        {icon}
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
    </div>
  );
};

export default StatsDashboard;
