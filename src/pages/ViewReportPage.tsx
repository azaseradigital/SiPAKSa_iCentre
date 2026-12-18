import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, Edit, FileText, User, Building, Calendar } from 'lucide-react';
import { getReportById } from '../services/giatLaporFirebaseService';
import { ReportData, reportPeriodOptions } from '../types/report';

export const ViewReportPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) loadData(id);
  }, [id]);

  const loadData = async (repId: string) => {
    setLoading(true);
    try {
      const data = await getReportById(repId);
      setReport(data);
    } catch (error) {
      console.error('Error loading report:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => window.print();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-[60vh] text-center">
        <p className="text-slate-500">Berkas laporan tidak ditemukan.</p>
      </div>
    );
  }

  return (
    <div className="text-slate-800 dark:text-slate-100 print:bg-white print:p-0 print:text-black">
      {/* Action Bar */}
      <div className="flex items-center justify-between gap-4 mb-6 print:hidden">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/giat-lapor')}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl font-bold">Detail Laporan Kegiatan</h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/giat-lapor/edit/${report.id}`)}
            className="inline-flex items-center gap-2 bg-amber-500 text-slate-950 px-4 py-2 rounded-xl text-sm font-bold"
          >
            <Edit className="w-4 h-4" /> Edit Laporan
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-bold"
          >
            <Printer className="w-4 h-4" /> Cetak Dokumen
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 md:p-8 shadow-sm border max-w-4xl mx-auto print:shadow-none print:border-none print:p-0">
        <div className="text-center border-b-2 border-slate-900 pb-4 mb-6 print:border-black">
          <h2 className="text-xl font-black uppercase">LEMBAGA PENDIDIKAN ISLAM AT-TAUHID</h2>
          <h3 className="text-base font-bold uppercase mt-1">LAPORAN KEGIATAN OPERASIONAL SEKOLAH</h3>
          <p className="text-xs text-slate-500">Periode: {reportPeriodOptions[report.period] || report.period} — Tanggal: {report.date}</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-xl mb-6 text-xs">
          <div><span className="text-slate-400 block font-semibold">Kepala Sekolah</span><span className="font-bold">{report.principalName}</span></div>
          <div><span className="text-slate-400 block font-semibold">Unit Sekolah</span><span className="font-bold">{report.schoolName}</span></div>
          <div><span className="text-slate-400 block font-semibold">Status Berkas</span><span className="font-bold uppercase text-emerald-600">{report.status}</span></div>
        </div>

        <div className="space-y-6 mb-8">
          <h4 className="font-bold text-base border-b pb-2">Rincian Kegiatan Terlaksana</h4>
          {report.activities?.map((act, idx) => (
            <div key={act.id || idx} className="p-4 border rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold text-sm text-emerald-700">
                <span>{idx + 1}. {act.title || 'Kegiatan Operasional'}</span>
                <span className="text-xs bg-emerald-50 px-2 py-0.5 rounded text-emerald-800">{act.category}</span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">{act.description}</p>
            </div>
          ))}
        </div>

        {report.signaturePrincipal && (
          <div className="mt-12 pt-8 border-t flex justify-end text-center text-xs">
            <div>
              <p className="text-slate-500 mb-2">Kepala Sekolah / Pelapor</p>
              <img src={report.signaturePrincipal} alt="Tanda Tangan" className="h-16 mx-auto my-2" />
              <p className="font-bold">( {report.principalName} )</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ViewReportPage;
