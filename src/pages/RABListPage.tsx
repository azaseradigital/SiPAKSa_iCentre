import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Filter, Eye, Edit, Trash2, DollarSign, Building } from 'lucide-react';
import { getRABs, deleteRAB } from '../services/giatLaporFirebaseService';
import { RABData } from '../types/rab';
import { useConfirm } from '@/components/layout';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const RABListPage: React.FC = () => {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [rabs, setRabs] = useState<RABData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await getRABs();
      setRabs(data);
    } catch (error) {
      console.error('Error fetching RAB list:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const lanjut = await confirm({
      title: 'Hapus dokumen RAB ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (lanjut) {
      try {
        await deleteRAB(id);
        setRabs(prev => prev.filter(r => r.id !== id));
      } catch (error) {
        console.error('Error deleting RAB:', error);
      }
    }
  };

  return (
    <div className="text-slate-800 dark:text-slate-100">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-900 rounded-2xl p-6 mb-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold mb-1">
            <DollarSign className="w-5 h-5" />
            <span>Modul Rencana Anggaran Biaya (RAB)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Daftar Pengajuan RAB
          </h1>
          <p className="text-emerald-100/90 text-sm mt-1">
            Pengajuan anggaran rutin, insidental, estimasi pekanan, dan persetujuan Mudir/Yayasan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => navigate('/rab-realization')}
            className="inline-flex items-center gap-2 bg-emerald-700/60 hover:bg-emerald-700/80 text-white font-medium px-4 py-2.5 rounded-xl border border-emerald-500/30 text-sm"
          >
            Realisasi Anggaran
          </button>

          <button
            onClick={() => navigate('/rab/new')}
            className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-5 py-2.5 rounded-xl shadow-lg transition text-sm"
          >
            <Plus className="w-4 h-4" />
            Buat RAB Baru
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600 mx-auto mb-2"></div>
            <p>Memuat daftar RAB...</p>
          </div>
        ) : rabs.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <DollarSign className="w-12 h-12 mx-auto mb-2 text-slate-500 dark:text-slate-400" />
            <p className="font-semibold text-slate-600 dark:text-slate-300">Belum ada pengajuan RAB.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-left text-sm">
              <TableHeader className="bg-slate-50 dark:bg-slate-900/60 border-b text-slate-500 font-semibold uppercase text-xs">
                <TableRow className="border-b-0 hover:bg-transparent">
                  <TableHead className="h-auto px-4 py-3 font-semibold">Lembaga / Kegiatan</TableHead>
                  <TableHead className="h-auto px-4 py-3 font-semibold">Periode & Tahun</TableHead>
                  <TableHead className="h-auto px-4 py-3 text-center font-semibold">Item Rutin / Insidental</TableHead>
                  <TableHead className="h-auto px-4 py-3 text-center font-semibold">Status</TableHead>
                  <TableHead className="h-auto px-4 py-3 text-right font-semibold">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 dark:divide-slate-700">
                {rabs.map(item => (
                  <TableRow key={item.id} className="border-b-0 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition">
                    <TableCell className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                      {item.rabType === 'kegiatan' ? (
                        <div className="space-y-0.5">
                          <div>{item.activityName || '-'}</div>
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase text-teal-700 bg-teal-100">
                            Kegiatan
                          </span>
                        </div>
                      ) : (
                        item.institutionName
                      )}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div>{item.period} {item.year}</div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-center text-xs">
                      {item.routineExpenses?.length || 0} Rutin / {item.incidentalExpenses?.length || 0} Insidental
                    </TableCell>
                    <TableCell className="px-4 py-3 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                        item.status === 'approved' ? 'text-emerald-600 bg-emerald-100' :
                        item.status === 'submitted' ? 'text-blue-600 bg-blue-100' : 'text-slate-600 bg-slate-100'
                      }`}>
                        {item.status}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right space-x-1">
                      <button
                        onClick={() => navigate(`/rab/edit/${item.id}`)}
                        className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg transition"
                        title="Edit RAB"
                      >
                        <Edit className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
};

export default RABListPage;
