import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Send, 
  Plus, 
  Trash2, 
  PenTool, 
  DollarSign, 
  FileSpreadsheet, 
  FileText,
  Building,
  Calendar,
  Calculator
} from 'lucide-react';
import { getRABById, saveRAB } from '../services/giatLaporFirebaseService';
import { 
  RABData, 
  ExpenseItem, 
  defaultRABData, 
  sourceOfFundOptions, 
  unitTypeOptions, 
  weekNumberOptions,
  WeeklyBudgetSummary
} from '../types/rab';
import SignaturePadModal from '../components/SignaturePadModal';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useToast } from '@/components/ui/use-toast';

export const RABPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const { toast } = useToast();

  const [loading, setLoading] = useState(false);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [rabData, setRabData] = useState<RABData>(defaultRABData);

  // Signature Modal state
  const [showSigModal, setShowSigModal] = useState(false);
  const [targetSigField, setTargetSigField] = useState<
    'signatureKabidUmum' | 'signatureBendaharaYayasan' | 'signatureSekretarisYayasan' | 'signatureKepalaMTA'
  >('signatureKepalaMTA');

  // Signatory Names
  const [kabidName, setKabidName] = useState('Ustadz Ali Agustian, LC');
  const [bendaharaName, setBendaharaName] = useState('Ikhwan Fadhillah, S.E.');
  const [sekretarisName, setSekretarisName] = useState('Fathurrohman, S.E.');
  const [kepalaName, setKepalaName] = useState('Azali Abdul Ghani');
  const [locationDate, setLocationDate] = useState('Pangkalpinang, 25 Juli 2025');

  useEffect(() => {
    if (isEdit && id) {
      loadData(id);
    }
  }, [id]);

  const loadData = async (rabId: string) => {
    setLoading(true);
    try {
      const data = await getRABById(rabId);
      if (data) {
        setRabData(data);
      }
    } catch (error) {
      console.error('Error loading RAB:', error);
    } finally {
      setLoading(false);
    }
  };

  // Helper adding items
  const handleAddItem = (type: 'routine' | 'incidental') => {
    const newItem: ExpenseItem = {
      id: `${type === 'routine' ? 'RUT' : 'INC'}-${Date.now()}`,
      description: '',
      volume: 1,
      unit: 'pcs/unit',
      unitPrice: 0,
      amount: 0,
      sourceOfFund: 'Yayasan',
      estimatedWeek: 'Pekan 1'
    };

    setRabData(prev => ({
      ...prev,
      [type === 'routine' ? 'routineExpenses' : 'incidentalExpenses']: [
        ...prev[type === 'routine' ? 'routineExpenses' : 'incidentalExpenses'],
        newItem
      ]
    }));
  };

  const handleRemoveItem = (type: 'routine' | 'incidental', idx: number) => {
    setRabData(prev => ({
      ...prev,
      [type === 'routine' ? 'routineExpenses' : 'incidentalExpenses']: prev[
        type === 'routine' ? 'routineExpenses' : 'incidentalExpenses'
      ].filter((_, i) => i !== idx)
    }));
  };

  const handleUpdateItem = (type: 'routine' | 'incidental', idx: number, field: keyof ExpenseItem, val: any) => {
    setRabData(prev => {
      const listKey = type === 'routine' ? 'routineExpenses' : 'incidentalExpenses';
      const updated = [...prev[listKey]];
      const item = { ...updated[idx], [field]: val };
      
      const vol = typeof item.volume === 'number' ? item.volume : 0;
      const price = typeof item.unitPrice === 'number' ? item.unitPrice : 0;
      item.amount = vol * price;
      
      updated[idx] = item;
      return { ...prev, [listKey]: updated };
    });
  };

  // Compute Weekly Summary matrix (Yayasan, BOS, Komite, Donasi per Pekan 1-5)
  const computeWeeklySummary = (): WeeklyBudgetSummary => {
    const summary: WeeklyBudgetSummary = {
      yayasan: [0, 0, 0, 0, 0],
      bos: [0, 0, 0, 0, 0],
      komite: [0, 0, 0, 0, 0],
      donasi: [0, 0, 0, 0, 0],
      total: [0, 0, 0, 0, 0]
    };

    const allItems = [...rabData.routineExpenses, ...rabData.incidentalExpenses];

    allItems.forEach(item => {
      if (!item.amount || !item.sourceOfFund || !item.estimatedWeek) return;
      
      const weekIdx = parseInt(item.estimatedWeek.replace('Pekan ', '')) - 1;
      if (weekIdx < 0 || weekIdx > 4) return;

      const source = item.sourceOfFund.toLowerCase();
      if (source === 'yayasan') summary.yayasan[weekIdx] += item.amount;
      else if (source === 'bos') summary.bos[weekIdx] += item.amount;
      else if (source === 'komite') summary.komite[weekIdx] += item.amount;
      else if (source === 'donasi') summary.donasi[weekIdx] += item.amount;
    });

    for (let i = 0; i < 5; i++) {
      summary.total[i] = summary.yayasan[i] + summary.bos[i] + summary.komite[i] + summary.donasi[i];
    }

    return summary;
  };

  const weeklySummary = computeWeeklySummary();

  // Calculate Subtotals & Total
  const subTotalRoutine = rabData.routineExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);
  const subTotalIncidental = rabData.incidentalExpenses.reduce((sum, item) => sum + (item.amount || 0), 0);
  const grandTotal = subTotalRoutine + subTotalIncidental;

  const isKegiatan = rabData.rabType === 'kegiatan';
  const documentName = isKegiatan
    ? (rabData.activityName ?? '').trim() || 'Kegiatan'
    : rabData.institutionName;

  const handleSave = async (status: 'draft' | 'submitted') => {
    if (isKegiatan && !(rabData.activityName ?? '').trim()) {
      toast({ title: 'Nama kegiatan wajib diisi untuk RAB kegiatan', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const effectiveId = id ?? savedDraftId ?? '';
      const payload: Partial<RABData> = {
        ...rabData,
        status,
        weeklySummary
      };

      if (effectiveId) {
        payload.id = effectiveId;
      } else {
        delete payload.id;
      }

      const savedId = await saveRAB(payload);
      toast({ title: `Dokumen RAB berhasil disimpan sebagai ${status.toUpperCase()}` });
      if (status === 'submitted') {
        navigate('/rab');
      } else if (!effectiveId && savedId) {
        setSavedDraftId(savedId);
      }
    } catch (error) {
      console.error('Error saving RAB:', error);
      toast({ title: 'Gagal menyimpan dokumen RAB', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  // Export to Excel
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: RAB
    const rabRows = [
      [isKegiatan ? 'RENCANA ANGGARAN BELANJA KEGIATAN' : 'RENCANA ANGGARAN BELANJA'],
      isKegiatan
        ? ['Kegiatan', rabData.activityName, '', '', '', 'Periode', rabData.period, 'Tahun', rabData.year]
        : ['Lembaga', rabData.institutionName, '', '', '', 'Periode', rabData.period, 'Tahun', rabData.year],
      [''],
      ['Uraian Kegiatan', 'Volume', 'Satuan', 'Harga Satuan (Rp)', 'Jumlah (Rp)', 'Sumber Dana', 'Perkiraan Waktu Belanja'],
      ['A. BELANJA RUTIN'],
      ...rabData.routineExpenses.map(i => [i.description, i.volume, i.unit, i.unitPrice, i.amount, i.sourceOfFund, i.estimatedWeek]),
      ['Sub Total Belanja Rutin', '', '', '', subTotalRoutine, '', ''],
      [''],
      ['B. BELANJA INSIDENTIL'],
      ...rabData.incidentalExpenses.map(i => [i.description, i.volume, i.unit, i.unitPrice, i.amount, i.sourceOfFund, i.estimatedWeek]),
      ['Sub Total Belanja Insidentil', '', '', '', subTotalIncidental, '', ''],
      [''],
      ['TOTAL ANGGARAN KESELURUHAN', '', '', '', grandTotal, '', '']
    ];

    const ws1 = XLSX.utils.aoa_to_sheet(rabRows);
    XLSX.utils.book_append_sheet(wb, ws1, 'RAB');

    // Sheet 2: Ringkasan Pekanan
    const summaryRows = [
      ['RINGKASAN KEBUTUHAN DANA PER PEKAN'],
      ['Sumber Dana', 'Pekan 1', 'Pekan 2', 'Pekan 3', 'Pekan 4', 'Pekan 5', 'Total'],
      ['Yayasan', ...weeklySummary.yayasan, weeklySummary.yayasan.reduce((a, b) => a + b, 0)],
      ['BOS', ...weeklySummary.bos, weeklySummary.bos.reduce((a, b) => a + b, 0)],
      ['Komite', ...weeklySummary.komite, weeklySummary.komite.reduce((a, b) => a + b, 0)],
      ['Donasi', ...weeklySummary.donasi, weeklySummary.donasi.reduce((a, b) => a + b, 0)],
      ['Jumlah Total', ...weeklySummary.total, grandTotal]
    ];

    const ws2 = XLSX.utils.aoa_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, ws2, 'Ringkasan Pekanan');

    XLSX.writeFile(wb, `RAB_${documentName}_${rabData.period}_${rabData.year}.xlsx`);
  };

  // Signature PNGs are transparent; flatten onto white so the PDF never shows a black box.
  const flattenSignatureOnWhite = (dataUrl: string): Promise<string> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context tidak tersedia'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Gambar tanda tangan tidak valid'));
      img.src = dataUrl;
    });

  // Export to PDF
  const handleExportPDF = async () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(isKegiatan ? 'RENCANA ANGGARAN BELANJA KEGIATAN' : 'RENCANA ANGGARAN BELANJA', 105, 15, { align: 'center' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const headerInfo = isKegiatan
      ? `Kegiatan: ${rabData.activityName}   |   Periode: ${rabData.period} ${rabData.year}`
      : `Lembaga: ${rabData.institutionName}   |   Periode: ${rabData.period} ${rabData.year}`;
    doc.text(headerInfo, 105, 22, { align: 'center' });

    // Table A: Rutin
    autoTable(doc, {
      startY: 28,
      head: [['Uraian Kegiatan Rutin', 'Vol', 'Satuan', 'Harga Satuan (Rp)', 'Jumlah (Rp)', 'Sumber Dana', 'Pekan']],
      body: [
        ...rabData.routineExpenses.map(i => [
          i.description || '-',
          i.volume,
          i.unit,
          (i.unitPrice || 0).toLocaleString('id-ID'),
          (i.amount || 0).toLocaleString('id-ID'),
          i.sourceOfFund,
          i.estimatedWeek
        ]),
        ['Sub Total Belanja Rutin', '', '', '', `Rp ${subTotalRoutine.toLocaleString('id-ID')}`, '', '']
      ],
      styles: { fontSize: 8 },
      headStyles: { fillColor: [16, 185, 129] }
    });

    const finalY1 = (doc as any).lastAutoTable.finalY || 60;

    // Table B: Insidentil
    autoTable(doc, {
      startY: finalY1 + 6,
      head: [['Uraian Kegiatan Insidentil', 'Vol', 'Satuan', 'Harga Satuan (Rp)', 'Jumlah (Rp)', 'Sumber Dana', 'Pekan']],
      body: [
        ...rabData.incidentalExpenses.map(i => [
          i.description || '-',
          i.volume,
          i.unit,
          (i.unitPrice || 0).toLocaleString('id-ID'),
          (i.amount || 0).toLocaleString('id-ID'),
          i.sourceOfFund,
          i.estimatedWeek
        ]),
        ['Sub Total Belanja Insidentil', '', '', '', `Rp ${subTotalIncidental.toLocaleString('id-ID')}`, '', '']
      ],
      styles: { fontSize: 8 },
      headStyles: { fillColor: [13, 148, 136] }
    });

    const finalY2 = (doc as any).lastAutoTable.finalY || 100;

    doc.setFont('helvetica', 'bold');
    doc.text(`TOTAL ANGGARAN KESELURUHAN: Rp ${grandTotal.toLocaleString('id-ID')}`, 14, finalY2 + 10);

    // Lembar persetujuan tanda tangan
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 14;
    const contentWidth = pageWidth - marginX * 2;

    let signY = finalY2 + 20;
    const signBlockHeight = 42;
    if (signY + signBlockHeight > pageHeight - 12) {
      doc.addPage();
      signY = 20;
    }

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Lembar Persetujuan Tanda Tangan RAB', marginX, signY);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(locationDate, pageWidth - marginX, signY, { align: 'right' });
    doc.setDrawColor(200, 200, 200);
    doc.line(marginX, signY + 2, pageWidth - marginX, signY + 2);

    const signatories = [
      { role: 'Mudir Umum', name: kabidName, signature: rabData.signatureKabidUmum },
      { role: 'Bendahara Yayasan', name: bendaharaName, signature: rabData.signatureBendaharaYayasan },
      { role: 'Sekretaris Yayasan', name: sekretarisName, signature: rabData.signatureSekretarisYayasan },
      { role: 'Kepala MTA / Sekolah', name: kepalaName, signature: rabData.signatureKepalaMTA },
    ];

    const flattenedSignatures = await Promise.all(
      signatories.map(async s => {
        if (!s.signature) return null;
        try {
          return await flattenSignatureOnWhite(s.signature);
        } catch (err) {
          console.error('Gagal menyiapkan tanda tangan untuk PDF:', err);
          return null;
        }
      })
    );

    const colWidth = contentWidth / signatories.length;
    signatories.forEach((s, idx) => {
      const centerX = marginX + colWidth * idx + colWidth / 2;

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(s.role, centerX, signY + 9, { align: 'center' });

      const signatureImg = flattenedSignatures[idx];
      if (signatureImg) {
        try {
          const props = doc.getImageProperties(signatureImg);
          const maxW = colWidth - 8;
          const maxH = 14;
          const ratio = Math.min(maxW / props.width, maxH / props.height);
          const imgW = props.width * ratio;
          const imgH = props.height * ratio;
          doc.addImage(signatureImg, 'PNG', centerX - imgW / 2, signY + 12 + (maxH - imgH) / 2, imgW, imgH, undefined, 'FAST');
        } catch (err) {
          console.error('Gagal menambahkan tanda tangan ke PDF:', err);
        }
      }

      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text(s.name, centerX, signY + 33, { align: 'center', maxWidth: colWidth - 4 });
      doc.setDrawColor(140, 140, 140);
      doc.line(centerX - (colWidth - 10) / 2, signY + 34.5, centerX + (colWidth - 10) / 2, signY + 34.5);
    });

    doc.save(`RAB_${documentName}_${rabData.period}_${rabData.year}.pdf`);
  };

  return (
    <div className="pb-24 text-slate-800 dark:text-slate-100">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/rab')}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
              <DollarSign className="w-6 h-6 text-emerald-600" />
              {isEdit ? 'Edit Rencana Anggaran Belanja (RAB)' : 'Form Penyusunan Rencana Anggaran Belanja (RAB)'}
            </h1>
            <p className="text-xs md:text-sm text-slate-500">
              Format Penyusunan RAB Resmi Lembaga Pendidikan Islam At-Tauhid.
            </p>
          </div>
        </div>

        {/* Action Buttons: PDF & Excel Export */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow transition"
          >
            <FileText className="w-4 h-4" /> Download PDF
          </button>

          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow transition"
          >
            <FileSpreadsheet className="w-4 h-4" /> Download Excel
          </button>
        </div>
      </div>

      {/* Top Layout: Metadata & Weekly Summary Table Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Left 1 Col: Metadata */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
          <h3 className="font-bold text-sm border-b pb-2 flex items-center gap-2">
            <Building className="w-4 h-4 text-emerald-600" /> Informasi Dokumen RAB
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Jenis RAB *</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRabData(prev => ({ ...prev, rabType: 'lembaga' }))}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  !isKegiatan
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                Lembaga
              </button>
              <button
                type="button"
                onClick={() => setRabData(prev => ({ ...prev, rabType: 'kegiatan' }))}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                  isKegiatan
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                Kegiatan
              </button>
            </div>
          </div>

          {isKegiatan ? (
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nama Kegiatan *</label>
              <input
                type="text"
                value={rabData.activityName ?? ''}
                onChange={e => setRabData(prev => ({ ...prev, activityName: e.target.value }))}
                placeholder="Misal: Workshop Kurikulum 2026"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nama Lembaga *</label>
              <select
                value={rabData.institutionName}
                onChange={e => setRabData({ ...rabData, institutionName: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="MTA">MTA</option>
                <option value="SMAITA">SMAITA</option>
                <option value="SMPITA">SMPITA</option>
                <option value="SDITA">SDITA</option>
                <option value="Yayasan At Tauhid">Yayasan At Tauhid</option>
                <option value="Ponpes IC At Tauhid">Ponpes IC At Tauhid</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Periode Bulan *</label>
              <input
                type="text"
                value={rabData.period}
                onChange={e => setRabData({ ...rabData, period: e.target.value })}
                placeholder="Misal: Oktober"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-bold outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Tahun *</label>
              <input
                type="text"
                value={rabData.year}
                onChange={e => setRabData({ ...rabData, year: e.target.value })}
                placeholder="2025"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border rounded-xl text-sm font-bold outline-none"
              />
            </div>
          </div>

          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800">
            <span className="text-xs text-slate-500 block font-semibold">Total Anggaran Keseluruhan</span>
            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400">
              Rp {grandTotal.toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Right 2 Cols: Ringkasan Kebutuhan Dana Per Pekan */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-700">
          <h3 className="font-bold text-sm border-b pb-2 mb-3 flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-600" /> Ringkasan Kebutuhan Dana Per Pekan
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-700">
              <thead className="bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-bold">
                <tr>
                  <th className="p-2 border-r border-b">Sumber Dana</th>
                  <th className="p-2 border-r border-b text-center">Pekan 1</th>
                  <th className="p-2 border-r border-b text-center">Pekan 2</th>
                  <th className="p-2 border-r border-b text-center">Pekan 3</th>
                  <th className="p-2 border-r border-b text-center">Pekan 4</th>
                  <th className="p-2 border-r border-b text-center">Pekan 5</th>
                  <th className="p-2 border-b text-right">Jumlah Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700 font-mono">
                <tr>
                  <td className="p-2 font-bold border-r">Yayasan</td>
                  {weeklySummary.yayasan.map((v, i) => (
                    <td key={i} className="p-2 border-r text-center">{v > 0 ? v.toLocaleString('id-ID') : '-'}</td>
                  ))}
                  <td className="p-2 text-right font-bold text-emerald-600">
                    {weeklySummary.yayasan.reduce((a, b) => a + b, 0).toLocaleString('id-ID')}
                  </td>
                </tr>

                <tr>
                  <td className="p-2 font-bold border-r">BOS</td>
                  {weeklySummary.bos.map((v, i) => (
                    <td key={i} className="p-2 border-r text-center">{v > 0 ? v.toLocaleString('id-ID') : '-'}</td>
                  ))}
                  <td className="p-2 text-right font-bold text-emerald-600">
                    {weeklySummary.bos.reduce((a, b) => a + b, 0).toLocaleString('id-ID')}
                  </td>
                </tr>

                <tr>
                  <td className="p-2 font-bold border-r">Komite</td>
                  {weeklySummary.komite.map((v, i) => (
                    <td key={i} className="p-2 border-r text-center">{v > 0 ? v.toLocaleString('id-ID') : '-'}</td>
                  ))}
                  <td className="p-2 text-right font-bold text-emerald-600">
                    {weeklySummary.komite.reduce((a, b) => a + b, 0).toLocaleString('id-ID')}
                  </td>
                </tr>

                <tr>
                  <td className="p-2 font-bold border-r">Donasi</td>
                  {weeklySummary.donasi.map((v, i) => (
                    <td key={i} className="p-2 border-r text-center">{v > 0 ? v.toLocaleString('id-ID') : '-'}</td>
                  ))}
                  <td className="p-2 text-right font-bold text-emerald-600">
                    {weeklySummary.donasi.reduce((a, b) => a + b, 0).toLocaleString('id-ID')}
                  </td>
                </tr>

                <tr className="bg-emerald-50 dark:bg-emerald-950/60 font-bold text-slate-900 dark:text-slate-100">
                  <td className="p-2 border-r">Jumlah Total</td>
                  {weeklySummary.total.map((v, i) => (
                    <td key={i} className="p-2 border-r text-center text-emerald-700 dark:text-emerald-300">
                      {v > 0 ? v.toLocaleString('id-ID') : '-'}
                    </td>
                  ))}
                  <td className="p-2 text-right text-emerald-700 dark:text-emerald-300">
                    Rp {grandTotal.toLocaleString('id-ID')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Section A: Belanja Rutin Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">A. Belanja Rutin</h3>
            <p className="text-xs text-slate-400">Pengeluaran operasional bulanan yang rutin terjadi.</p>
          </div>
          <button
            onClick={() => handleAddItem('routine')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-500 transition"
          >
            <Plus className="w-4 h-4" /> Tambah Baris Rutin
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-700">
            <thead className="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-bold border-b">
              <tr>
                <th className="p-2.5">Uraian Kegiatan Kebutuhan</th>
                <th className="p-2.5 w-20 text-center">Vol</th>
                <th className="p-2.5 w-32">Satuan</th>
                <th className="p-2.5 w-32 text-right">Harga Satuan (Rp)</th>
                <th className="p-2.5 w-36 text-right">Jumlah Total (Rp)</th>
                <th className="p-2.5 w-28">Sumber Dana</th>
                <th className="p-2.5 w-28">Pekan Belanja</th>
                <th className="p-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {rabData.routineExpenses.map((item, idx) => (
                <tr key={item.id}>
                  <td className="p-2">
                    <input
                      type="text"
                      value={item.description}
                      onChange={e => handleUpdateItem('routine', idx, 'description', e.target.value)}
                      placeholder="Nama kebutuhan rutin..."
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.volume}
                      onChange={e => handleUpdateItem('routine', idx, 'volume', parseFloat(e.target.value) || 0)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs text-center outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={item.unit}
                      onChange={e => handleUpdateItem('routine', idx, 'unit', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs outline-none"
                    >
                      <option value="Orang/Bulan">Orang/Bulan</option>
                      <option value="Buah (pcs/unit)">Buah (pcs/unit)</option>
                      <option value="Pack (pak)">Pack (pak)</option>
                      <option value="Botol">Botol</option>
                      <option value="Rim">Rim</option>
                      <option value="Dus">Dus</option>
                      <option value="Set">Set</option>
                      <option value="Meter">Meter</option>
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.unitPrice}
                      onChange={e => handleUpdateItem('routine', idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs text-right font-mono outline-none"
                    />
                  </td>
                  <td className="p-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {(item.amount || 0).toLocaleString('id-ID')}
                  </td>
                  <td className="p-2">
                    <select
                      value={item.sourceOfFund}
                      onChange={e => handleUpdateItem('routine', idx, 'sourceOfFund', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs outline-none"
                    >
                      {sourceOfFundOptions.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="p-2">
                    <select
                      value={item.estimatedWeek}
                      onChange={e => handleUpdateItem('routine', idx, 'estimatedWeek', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs outline-none"
                    >
                      {weekNumberOptions.map(w => <option key={w} value={w}>{w}</option>)}
                    </select>
                  </td>
                  <td className="p-2 text-center">
                    <button onClick={() => handleRemoveItem('routine', idx)} className="text-rose-500 hover:text-rose-700 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-100 dark:bg-slate-900 font-bold text-slate-900 dark:text-slate-100">
                <td colSpan={4} className="p-2.5 text-right uppercase">Sub Total Belanja Rutin:</td>
                <td className="p-2.5 text-right font-mono text-emerald-600 text-sm">Rp {subTotalRoutine.toLocaleString('id-ID')}</td>
                <td colSpan={3}></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Section B: Belanja Insidentil Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-2 border-b">
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
              B. Belanja Insidentil <span className="text-xs text-rose-500 font-normal">(*wajib sebutkan nama kegiatan)</span>
            </h3>
            <p className="text-xs text-slate-400">Pengeluaran khusus event/kegiatan tertentu.</p>
          </div>
          <button
            onClick={() => handleAddItem('incidental')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-600 text-white rounded-xl text-xs font-bold hover:bg-teal-500 transition"
          >
            <Plus className="w-4 h-4" /> Tambah Baris Insidentil
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-700">
            <thead className="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-bold border-b">
              <tr>
                <th className="p-2.5">Uraian Kegiatan Insidentil</th>
                <th className="p-2.5 w-20 text-center">Vol</th>
                <th className="p-2.5 w-32">Satuan</th>
                <th className="p-2.5 w-32 text-right">Harga Satuan (Rp)</th>
                <th className="p-2.5 w-36 text-right">Jumlah Total (Rp)</th>
                <th className="p-2.5 w-28">Sumber Dana</th>
                <th className="p-2.5 w-28">Pekan Belanja</th>
                <th className="p-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {rabData.incidentalExpenses.map((item, idx) => (
                <tr key={item.id}>
                  <td className="p-2">
                    <input
                      type="text"
                      value={item.description}
                      onChange={e => handleUpdateItem('incidental', idx, 'description', e.target.value)}
                      placeholder="Nama kegiatan & kebutuhan..."
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.volume}
                      onChange={e => handleUpdateItem('incidental', idx, 'volume', parseFloat(e.target.value) || 0)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs text-center outline-none"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      value={item.unit}
                      onChange={e => handleUpdateItem('incidental', idx, 'unit', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs outline-none"
                    >
                      <option value="Orang/Bulan">Orang/Bulan</option>
                      <option value="Buah (pcs/unit)">Buah (pcs/unit)</option>
                      <option value="Pack (pak)">Pack (pak)</option>
                      <option value="Botol">Botol</option>
                      <option value="Rim">Rim</option>
                      <option value="Dus">Dus</option>
                      <option value="Set">Set</option>
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      value={item.unitPrice}
                      onChange={e => handleUpdateItem('incidental', idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs text-right font-mono outline-none"
                    />
                  </td>
                  <td className="p-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {(item.amount || 0).toLocaleString('id-ID')}
                  </td>
                  <td className="p-2">
                    <select
                      value={item.sourceOfFund}
                      onChange={e => handleUpdateItem('incidental', idx, 'sourceOfFund', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs outline-none"
                    >
                      {sourceOfFundOptions.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="p-2">
                    <select
                      value={item.estimatedWeek}
                      onChange={e => handleUpdateItem('incidental', idx, 'estimatedWeek', e.target.value)}
                      className="w-full p-1.5 bg-slate-50 dark:bg-slate-900 border rounded-lg text-xs outline-none"
                    >
                      {weekNumberOptions.map(w => <option key={w} value={w}>{w}</option>)}
                    </select>
                  </td>
                  <td className="p-2 text-center">
                    <button onClick={() => handleRemoveItem('incidental', idx)} className="text-rose-500 hover:text-rose-700 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-100 dark:bg-slate-900 font-bold text-slate-900 dark:text-slate-100">
                <td colSpan={4} className="p-2.5 text-right uppercase">Sub Total Belanja Insidentil:</td>
                <td className="p-2.5 text-right font-mono text-emerald-600 text-sm">Rp {subTotalIncidental.toLocaleString('id-ID')}</td>
                <td colSpan={3}></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Signatures Section: 4 Tanda Tangan Sesuai Template Google Sheets */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 mb-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <h3 className="font-bold text-base">Lembar Persetujuan Tanda Tangan RAB</h3>
          <input
            type="text"
            value={locationDate}
            onChange={e => setLocationDate(e.target.value)}
            className="text-right text-xs font-semibold bg-transparent border-b border-dashed border-slate-300 outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-center text-xs">
          {/* 1. Mudir Umum */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between h-48">
            <span className="font-semibold text-slate-500">Mudir Umum</span>
            <div className="my-2 flex justify-center">
              {rabData.signatureKabidUmum ? (
                <img src={rabData.signatureKabidUmum} alt="Mudir Umum" className="h-16 object-contain" />
              ) : (
                <button
                  type="button"
                  onClick={() => { setTargetSigField('signatureKabidUmum'); setShowSigModal(true); }}
                  className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg text-xs font-bold inline-flex items-center gap-1"
                >
                  <PenTool className="w-3.5 h-3.5" /> Tanda Tangan
                </button>
              )}
            </div>
            <input
              type="text"
              value={kabidName}
              onChange={e => setKabidName(e.target.value)}
              className="text-center font-bold border-b border-dashed bg-transparent outline-none"
            />
          </div>

          {/* 2. Bendahara Yayasan */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between h-48">
            <span className="font-semibold text-slate-500">Bendahara Yayasan</span>
            <div className="my-2 flex justify-center">
              {rabData.signatureBendaharaYayasan ? (
                <img src={rabData.signatureBendaharaYayasan} alt="Bendahara" className="h-16 object-contain" />
              ) : (
                <button
                  type="button"
                  onClick={() => { setTargetSigField('signatureBendaharaYayasan'); setShowSigModal(true); }}
                  className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg text-xs font-bold inline-flex items-center gap-1"
                >
                  <PenTool className="w-3.5 h-3.5" /> Tanda Tangan
                </button>
              )}
            </div>
            <input
              type="text"
              value={bendaharaName}
              onChange={e => setBendaharaName(e.target.value)}
              className="text-center font-bold border-b border-dashed bg-transparent outline-none"
            />
          </div>

          {/* 3. Sekretaris Yayasan */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between h-48">
            <span className="font-semibold text-slate-500">Sekretaris Yayasan</span>
            <div className="my-2 flex justify-center">
              {rabData.signatureSekretarisYayasan ? (
                <img src={rabData.signatureSekretarisYayasan} alt="Sekretaris" className="h-16 object-contain" />
              ) : (
                <button
                  type="button"
                  onClick={() => { setTargetSigField('signatureSekretarisYayasan'); setShowSigModal(true); }}
                  className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg text-xs font-bold inline-flex items-center gap-1"
                >
                  <PenTool className="w-3.5 h-3.5" /> Tanda Tangan
                </button>
              )}
            </div>
            <input
              type="text"
              value={sekretarisName}
              onChange={e => setSekretarisName(e.target.value)}
              className="text-center font-bold border-b border-dashed bg-transparent outline-none"
            />
          </div>

          {/* 4. Kepala MTA / Kepala Sekolah */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between h-48">
            <span className="font-semibold text-slate-500">Kepala MTA / Sekolah</span>
            <div className="my-2 flex justify-center">
              {rabData.signatureKepalaMTA ? (
                <img src={rabData.signatureKepalaMTA} alt="Kepala" className="h-16 object-contain" />
              ) : (
                <button
                  type="button"
                  onClick={() => { setTargetSigField('signatureKepalaMTA'); setShowSigModal(true); }}
                  className="px-3 py-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg text-xs font-bold inline-flex items-center gap-1"
                >
                  <PenTool className="w-3.5 h-3.5" /> Tanda Tangan
                </button>
              )}
            </div>
            <input
              type="text"
              value={kepalaName}
              onChange={e => setKepalaName(e.target.value)}
              className="text-center font-bold border-b border-dashed bg-transparent outline-none"
            />
          </div>
        </div>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 dark:bg-slate-800/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-700 p-4 shadow-xl z-30 flex items-center justify-between max-w-7xl mx-auto">
        <div className="text-xs text-slate-500 hidden sm:block">
          Total RAB: <strong className="text-emerald-600 text-sm font-black">Rp {grandTotal.toLocaleString('id-ID')}</strong>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button
            disabled={loading}
            onClick={() => handleSave('draft')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-slate-100 dark:bg-slate-700 px-5 py-2.5 rounded-xl font-semibold text-xs transition"
          >
            <Save className="w-4 h-4" /> Simpan Draft
          </button>

          <button
            disabled={loading}
            onClick={() => handleSave('submitted')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-2.5 rounded-xl font-bold text-xs shadow-lg shadow-emerald-600/30 transition transform active:scale-95"
          >
            <Send className="w-4 h-4" /> Submit RAB ke Yayasan
          </button>
        </div>
      </div>

      <SignaturePadModal
        isOpen={showSigModal}
        onClose={() => setShowSigModal(false)}
        onSave={img => setRabData(prev => ({ ...prev, [targetSigField]: img }))}
      />
    </div>
  );
};

export default RABPage;
