import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, DollarSign, CheckCircle } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export const RABRealizationPage: React.FC = () => {
  const navigate = useNavigate();
  const [period, setPeriod] = useState('September 2025');
  const [institution, setInstitution] = useState('SMAITA');

  const [realizations, setRealizations] = useState([
    { id: '1', item: 'Pengadaan Modul Pembelajaran Tahfidz', plannedAmount: 1500000, actualAmount: 1450000, notes: 'Sesuai dengan nota kuitansi' },
    { id: '2', item: 'Konsumsi Rapat Wali Murid', plannedAmount: 750000, actualAmount: 750000, notes: 'Lengkap dengan bukti kuitansi' }
  ]);

  const totalPlanned = realizations.reduce((acc, curr) => acc + curr.plannedAmount, 0);
  const totalActual = realizations.reduce((acc, curr) => acc + curr.actualAmount, 0);
  const deviasi = totalPlanned - totalActual;

  return (
    <div className="text-slate-800 dark:text-slate-100">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/rab')} className="p-2 bg-white dark:bg-slate-800 border rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-xl font-bold">Laporan Realisasi Pengeluaran Anggaran</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border">
          <span className="text-xs text-slate-400 font-semibold block">Total Anggaran Direncanakan</span>
          <span className="text-xl font-bold text-slate-900 dark:text-slate-100">Rp {totalPlanned.toLocaleString('id-ID')}</span>
        </div>

        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border">
          <span className="text-xs text-slate-400 font-semibold block">Total Realisasi Aktual</span>
          <span className="text-xl font-bold text-emerald-600">Rp {totalActual.toLocaleString('id-ID')}</span>
        </div>

        <div className="p-4 bg-white dark:bg-slate-800 rounded-2xl border">
          <span className="text-xs text-slate-400 font-semibold block">Deviasi / Sisa Anggaran</span>
          <span className="text-xl font-bold text-blue-600">Rp {deviasi.toLocaleString('id-ID')}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border shadow-sm">
        <h3 className="font-bold text-base border-b pb-3 mb-4">Rincian Realisasi Pengeluaran Dana</h3>
        <div className="overflow-x-auto">
          <Table className="w-full text-left text-xs">
            <TableHeader className="bg-slate-50 dark:bg-slate-900 uppercase text-slate-400 border-b">
              <TableRow className="border-b-0 hover:bg-transparent">
                <TableHead className="h-auto p-3 font-semibold">Item Kebutuhan</TableHead>
                <TableHead className="h-auto p-3 text-right font-semibold">Rencana RAB (Rp)</TableHead>
                <TableHead className="h-auto p-3 text-right font-semibold">Realisasi Aktual (Rp)</TableHead>
                <TableHead className="h-auto p-3 font-semibold">Catatan / Bukti Kuitansi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {realizations.map(r => (
                <TableRow key={r.id}>
                  <TableCell className="p-3 font-semibold">{r.item}</TableCell>
                  <TableCell className="p-3 text-right font-mono">{r.plannedAmount.toLocaleString('id-ID')}</TableCell>
                  <TableCell className="p-3 text-right font-mono font-bold text-emerald-600">{r.actualAmount.toLocaleString('id-ID')}</TableCell>
                  <TableCell className="p-3 text-slate-500">{r.notes}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};

export default RABRealizationPage;
