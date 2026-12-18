import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Filter, 
  Eye, 
  Edit, 
  Trash2, 
  FileText, 
  CheckCircle, 
  Clock, 
  Building 
} from 'lucide-react';
import { getReports, deleteReport } from '../services/giatLaporFirebaseService';
import { ReportData, reportPeriodOptions } from '../types/report';
import { useConfirm } from '@/components/layout';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const ReportsPage: React.FC = () => {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [reports, setReports] = useState<ReportData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await getReports();
      setReports(data);
    } catch (error) {
      console.error('Failed to load reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    const lanjut = await confirm({
      title: `Hapus laporan ${title}?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (lanjut) {
      try {
        await deleteReport(id);
        setReports(prev => prev.filter(r => r.id !== id));
      } catch (error) {
        console.error('Error deleting report:', error);
      }
    }
  };

  const filteredReports = reports.filter(item => {
    const matchesSearch = item.principalName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          item.schoolName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = selectedStatus === 'all' || item.status === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="text-slate-800 dark:text-slate-100">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-900 rounded-2xl p-6 mb-6 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold mb-1">
              <FileText className="w-5 h-5" />
              <span>Modul Giat-Lapor Kegiatan</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              Daftar Laporan Kegiatan Operasional
            </h1>
            <p className="text-emerald-100/90 text-sm mt-1">
              Pelaporan berkala kegiatan sekolah, evaluasi 6 bidang kinerja, dan pengajuan ke Yayasan.
            </p>
          </div>

          <button
            onClick={() => navigate('/giat-lapor/new')}
            className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold px-5 py-2.5 rounded-xl shadow-lg transition transform active:scale-95 text-sm"
          >
            <Plus className="w-4 h-4" />
            Buat Laporan Baru
          </button>
        </div>
      </div>

      {/* Filter & Search */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari kepala sekolah atau unit..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-3">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value)}
            className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="all">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600 mx-auto mb-2"></div>
            <p>Memuat data laporan...</p>
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <FileText className="w-12 h-12 mx-auto mb-2 text-slate-500 dark:text-slate-400" />
            <p className="font-semibold text-slate-600 dark:text-slate-300">Belum ada berkas laporan.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="w-full text-left text-sm">
              <TableHeader className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-semibold uppercase text-xs">
                <TableRow className="border-b-0 hover:bg-transparent">
                  <TableHead className="h-auto px-4 py-3 font-semibold">Tanggal / Periode</TableHead>
                  <TableHead className="h-auto px-4 py-3 font-semibold">Kepala Sekolah</TableHead>
                  <TableHead className="h-auto px-4 py-3 font-semibold">Unit Sekolah</TableHead>
                  <TableHead className="h-auto px-4 py-3 text-center font-semibold">Jumlah Kegiatan</TableHead>
                  <TableHead className="h-auto px-4 py-3 text-center font-semibold">Status</TableHead>
                  <TableHead className="h-auto px-4 py-3 text-right font-semibold">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 dark:divide-slate-700">
                {filteredReports.map(item => (
                  <TableRow key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition">
                    <TableCell className="px-4 py-3 font-semibold">
                      <div>{item.date}</div>
                      <div className="text-xs text-slate-400 font-normal">
                        {reportPeriodOptions[item.period] || item.period}
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                      {item.principalName}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border">
                        {item.schoolName}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-center font-bold">
                      {item.activities?.length || 0} Kegiatan
                    </TableCell>
                    <TableCell className="px-4 py-3 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                        item.status === 'approved' ? 'text-emerald-600 bg-emerald-100 dark:bg-emerald-950/50' :
                        item.status === 'submitted' ? 'text-blue-600 bg-blue-100 dark:bg-blue-950/50' : 'text-slate-600 bg-slate-100'
                      }`}>
                        {item.status}
                      </span>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right space-x-1">
                      <button
                        onClick={() => navigate(`/giat-lapor/view/${item.id}`)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition"
                        title="Lihat / Cetak"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => navigate(`/giat-lapor/edit/${item.id}`)}
                        className="p-1.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleDelete(item.id, item.date)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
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

export default ReportsPage;
