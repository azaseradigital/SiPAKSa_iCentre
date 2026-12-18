import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Award, 
  Save, 
  Calendar as CalendarIcon, 
  CheckCircle,
  Building
} from 'lucide-react';
import { 
  getAnnualSchedules, 
  saveAnnualSchedule, 
  AnnualScheduleEntry 
} from '../services/tahfidzSupervisionService';
import { useAuth } from '@/contexts/AuthContext';
import { isYayasanContext } from '@/components/SupervisionRoute';
import { useToast } from '@/components/ui/use-toast';

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const TahfidzAnnualSchedulePage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { role, position, roles, positions } = useAuth();
  const isYayasan = isYayasanContext(role, position, roles || [], positions || []);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedInstitution, setSelectedInstitution] = useState<string>('SMAITA');
  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState<{ [month: number]: AnnualScheduleEntry }>({});

  useEffect(() => {
    fetchAnnualData();
  }, [selectedYear, selectedInstitution]);

  const fetchAnnualData = async () => {
    setLoading(true);
    try {
      const data = await getAnnualSchedules(selectedYear);
      const map: { [month: number]: AnnualScheduleEntry } = {};

      data.forEach(item => {
        if (!selectedInstitution || item.institution === selectedInstitution) {
          map[item.month] = item;
        }
      });

      // Fill missing months defaults
      MONTHS.forEach((name, idx) => {
        const m = idx + 1;
        if (!map[m]) {
          map[m] = {
            year: selectedYear,
            month: m,
            month_name: name,
            target_supervisions: 4,
            completed_supervisions: 0,
            institution: selectedInstitution
          };
        }
      });

      setSchedules(map);
    } catch (error) {
      console.error('Failed to load annual schedule:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTargetChange = (month: number, value: number) => {
    setSchedules(prev => ({
      ...prev,
      [month]: {
        ...prev[month],
        target_supervisions: value
      }
    }));
  };

  const handleSaveAll = async () => {
    setLoading(true);
    try {
      const promises = Object.values(schedules).map(entry => saveAnnualSchedule(entry));
      await Promise.all(promises);
      toast({ title: 'Jadwal tahunan supervisi berhasil disimpan!' });
    } catch (error) {
      console.error('Error saving annual schedule:', error);
      toast({ title: 'Gagal menyimpan jadwal tahunan.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const totalTarget = Object.values(schedules).reduce((sum, s) => sum + (s.target_supervisions || 0), 0);
  const totalCompleted = Object.values(schedules).reduce((sum, s) => sum + (s.completed_supervisions || 0), 0);

  return (
    <div className="text-slate-800 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/tahfidz-supervision')}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
              <Award className="w-6 h-6 text-emerald-600" />
              Matriks Jadwal Tahunan Supervisi Tahfidz
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              Perencanaan kuota dan target pelaksanaan supervisi guru per bulan dalam 1 tahun ajaran.
            </p>
          </div>
        </div>

        {!isYayasan && (
          <button
            onClick={handleSaveAll}
            disabled={loading}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2.5 rounded-xl shadow-lg transition text-sm"
          >
            <Save className="w-4 h-4" />
            Simpan Matriks Tahunan
          </button>
        )}
      </div>

      {/* Selectors & Totals */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <CalendarIcon className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold text-slate-500">Tahun:</span>
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(Number(e.target.value))}
              className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value={2025}>2025</option>
              <option value={2026}>2026</option>
              <option value={2027}>2027</option>
            </select>
          </div>

          <div className="flex items-center gap-2 text-sm">
            <Building className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold text-slate-500">Lembaga:</span>
            <select
              value={selectedInstitution}
              onChange={e => setSelectedInstitution(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="SMAITA">SMAITA</option>
              <option value="SMPITA">SMPITA</option>
              <option value="SDITA">SDITA</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-6 bg-slate-50 dark:bg-slate-900 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Total Target Guru</span>
            <span className="text-base font-bold text-emerald-600">{totalTarget} Guru</span>
          </div>

          <div>
            <span className="text-xs text-slate-400 font-semibold block">Realisasi Selesai</span>
            <span className="text-base font-bold text-blue-600">{totalCompleted} Guru</span>
          </div>
        </div>
      </div>

      {/* Grid Months 1 to 12 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {MONTHS.map((monthName, idx) => {
          const monthNum = idx + 1;
          const entry = schedules[monthNum] || { target_supervisions: 4, completed_supervisions: 0 };

          return (
            <div
              key={monthNum}
              className="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700 mb-3">
                <span className="font-bold text-slate-900 dark:text-slate-100 text-base">
                  {monthName}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 rounded-md">
                  Bulan {monthNum}
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Target Kuota Guru Supervisi</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={entry.target_supervisions}
                    disabled={isYayasan}
                    onChange={e => handleTargetChange(monthNum, parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-bold text-center outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60 disabled:bg-slate-100 dark:disabled:bg-slate-800"
                  />
                </div>

                <div className="flex items-center justify-between text-xs pt-1 text-slate-500">
                  <span>Realisasi Selesai:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" /> {entry.completed_supervisions || 0} Guru
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TahfidzAnnualSchedulePage;
