import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Calendar as CalendarIcon, 
  Plus, 
  CheckCircle, 
  Clock, 
  XCircle, 
  User, 
  Building,
  Trash2
} from 'lucide-react';
import { 
  getSupervisionSchedules, 
  createSupervisionSchedule, 
  updateSupervisionSchedule, 
  deleteSupervisionSchedule,
  getTeachersList
} from '../services/tahfidzSupervisionService';
import { TahfidzSupervisionSchedule, Teacher, getStatusColor } from '../types/tahfidzSupervision';
import { useAuth } from '@/contexts/AuthContext';
import { isYayasanContext } from '@/components/SupervisionRoute';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';

export const TahfidzSupervisionSchedulePage: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { role, position, roles, positions } = useAuth();
  const isYayasan = isYayasanContext(role, position, roles || [], positions || []);
  const [schedules, setSchedules] = useState<TahfidzSupervisionSchedule[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [showModal, setShowModal] = useState(false);
  const [teacherName, setTeacherName] = useState('');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);
  const [scheduledTime, setScheduledTime] = useState('08:00');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [scheduleData, teacherData] = await Promise.all([
        getSupervisionSchedules(),
        getTeachersList()
      ]);
      setSchedules(scheduleData);
      setTeachers(teacherData);
    } catch (error) {
      console.error('Error fetching schedules:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherName.trim()) {
      toast({ title: 'Pilih atau isi nama guru.', variant: 'destructive' });
      return;
    }

    try {
      const newId = await createSupervisionSchedule({
        supervisor_id: 'supervisor_current',
        teacher_name: teacherName,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        status: 'scheduled',
        notes,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      setSchedules(prev => [
        ...prev,
        {
          id: newId,
          supervisor_id: 'supervisor_current',
          teacher_name: teacherName,
          scheduled_date: scheduledDate,
          scheduled_time: scheduledTime,
          status: 'scheduled',
          notes,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ]);

      setShowModal(false);
      setTeacherName('');
      setNotes('');
    } catch (error) {
      console.error('Failed to create schedule:', error);
      toast({ title: 'Gagal menambah jadwal.', variant: 'destructive' });
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: 'completed' | 'cancelled' | 'scheduled') => {
    try {
      await updateSupervisionSchedule(id, { status: newStatus });
      setSchedules(prev => prev.map(s => s.id === id ? { ...s, status: newStatus } : s));
    } catch (error) {
      console.error('Failed to update status:', error);
    }
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({
      title: 'Hapus jadwal supervisi?',
      description: 'Apakah Anda yakin ingin menghapus jadwal ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deleteSupervisionSchedule(id);
      setSchedules(prev => prev.filter(s => s.id !== id));
    } catch (error) {
      console.error('Failed to delete schedule:', error);
    }
  };

  return (
    <div className="text-slate-800 dark:text-slate-100">
      {/* Top Header */}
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
              <CalendarIcon className="w-6 h-6 text-emerald-600" />
              Penjadwalan Supervisi Guru Tahfidz
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              Kelola tanggal pengamatan dan jadwal kunjungan kelas supervisi ustadz/ustadzah.
            </p>
          </div>
        </div>

        {!isYayasan && (
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl shadow-lg transition text-sm"
          >
            <Plus className="w-4 h-4" />
            Tambah Jadwal Kunjungan
          </button>
        )}
      </div>

      {/* Schedule Table / List */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600 mx-auto mb-2"></div>
            <p>Memuat agenda jadwal...</p>
          </div>
        ) : schedules.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <CalendarIcon className="w-12 h-12 mx-auto mb-2 text-slate-500 dark:text-slate-400" />
            <p className="font-semibold text-slate-600 dark:text-slate-300">Belum ada agenda jadwal supervisi.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-semibold uppercase text-xs">
                <tr>
                  <th className="px-4 py-3">Tanggal & Waktu</th>
                  <th className="px-4 py-3">Guru Tahfidz</th>
                  <th className="px-4 py-3">Catatan / Fokus</th>
                  <th className="px-4 py-3 text-center">Status Agenda</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {schedules.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition">
                    <td className="px-4 py-3 font-semibold">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-emerald-600" />
                        <div>
                          {item.scheduled_date}
                          <span className="text-xs text-slate-400 font-normal block">{item.scheduled_time || '08:00'} WIB</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                      {item.teacher_name}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-xs max-w-xs truncate">
                      {item.notes || '-'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${getStatusColor(item.status)}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {!isYayasan && (
                        <>
                          {item.status === 'scheduled' && (
                            <>
                              <button
                                onClick={() => handleUpdateStatus(item.id, 'completed')}
                                className="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg text-xs font-bold transition inline-flex items-center gap-1"
                                title="Tandai Selesai"
                              >
                                <CheckCircle className="w-4 h-4" /> Selesai
                              </button>

                              <button
                                onClick={() => navigate('/tahfidz-supervision/new')}
                                className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-500 transition"
                              >
                                Isi Evaluasi
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                            title="Hapus Agenda"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Form Tambah Agenda */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700">
            <h3 className="text-lg font-bold mb-4">Tambah Agenda Jadwal Supervisi</h3>
            <form onSubmit={handleCreateSchedule} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Nama Guru Tahfidz *</label>
                <input
                  type="text"
                  list="teachers-list-modal"
                  required
                  value={teacherName}
                  onChange={e => setTeacherName(e.target.value)}
                  placeholder="Ketik atau pilih nama guru..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <datalist id="teachers-list-modal">
                  {teachers.map(t => <option key={t.id} value={t.name} />)}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={e => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Waktu Jam *</label>
                  <input
                    type="time"
                    required
                    value={scheduledTime}
                    onChange={e => setScheduledTime(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Catatan Fokus Pengamatan</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Misal: Fokus pengamatan talaqqi dan kelancaran..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold shadow-md"
                >
                  Simpan Jadwal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TahfidzSupervisionSchedulePage;
