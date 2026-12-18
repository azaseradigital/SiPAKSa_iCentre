import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, 
  Edit, 
  Trash2, 
  FileText, 
  RefreshCw, 
  Copy, 
  Send, 
  Download, 
  FileSpreadsheet 
} from 'lucide-react';
import { MemoData } from '../types/memo';
import { getMemos, deleteMemo, saveMemo } from '../services/giatLaporFirebaseService';
import { useAuth } from '@/contexts/AuthContext';
import { getMemoScope, filterMemosByScope } from '@/lib/memoScope';
import { resolveMemoLetterhead, getMemoInstitutionCode } from '../config/memoLetterhead';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import {
  DataTable,
  FilterBar,
  PageHeader,
  PageShell,
  SearchInput,
  SectionCard,
  StatusBadge,
  useConfirm,
} from '@/components/layout';
import type { DataTableColumn } from '@/components/layout';

export const MemoListPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    role, position, roles, positions,
    institution: authInstitution, assignedLembaga,
  } = useAuth();
  // Setiap lembaga hanya melihat memo lembaganya sendiri (admin/TU melihat semua).
  const scope = getMemoScope({
    role, position, roles, positions, institution: authInstitution, assignedLembaga,
  });
  const [memos, setMemos] = useState<MemoData[]>([]);
  const [filteredMemos, setFilteredMemos] = useState<MemoData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMemo, setSelectedMemo] = useState<MemoData | null>(null);
  const { toast } = useToast();
  const confirm = useConfirm();

  const loadData = async () => {
    setIsLoading(true);
    try {
      const list = await getMemos();
      const scoped = filterMemosByScope(list || [], scope);
      setMemos(scoped);
      setFilteredMemos(scoped);
    } catch (error) {
      console.error('Error fetching memos:', error);
      toast({ title: 'Gagal memuat memo', description: 'Periksa koneksi lalu coba lagi.', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope.unrestricted, scope.codes.join('|')]);

  useEffect(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) {
      setFilteredMemos(memos);
    } else {
      setFilteredMemos(
        memos.filter(
          m =>
            (m.memo_number || '').toLowerCase().includes(term) ||
            (m.institution || '').toLowerCase().includes(term) ||
            (m.subject || '').toLowerCase().includes(term) ||
            (m.to || '').toLowerCase().includes(term) ||
            (m.from || '').toLowerCase().includes(term) ||
            (m.document_title || '').toLowerCase().includes(term)
        )
      );
    }
  }, [searchTerm, memos]);

  const handleDelete = async (id: string, number: string) => {
    const ok = await confirm({
      title: 'Hapus memo?',
      description: `Memo "${number}" akan dihapus permanen dan tidak bisa dikembalikan.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteMemo(id);
      toast({ title: 'Memo dihapus', variant: 'success' });
      setSelectedMemo(null);
      loadData();
    } catch (error) {
      console.error('Error deleting memo:', error);
      toast({ title: 'Gagal menghapus memo', description: 'Coba lagi beberapa saat.', variant: 'destructive' });
    }
  };

  const handleSendToFoundation = async (memo: MemoData) => {
    const ok = await confirm({
      title: 'Kirim ke Yayasan?',
      description: `Memo "${memo.memo_number}" akan diteruskan ke kotak masuk Yayasan.`,
      confirmLabel: 'Kirim',
    });
    if (!ok) return;
    try {
      await saveMemo({
        ...memo,
        status: 'sent_to_foundation',
        sent_to_foundation_at: new Date().toISOString()
      });
      toast({ title: 'Memo terkirim ke Yayasan', variant: 'success' });
      setSelectedMemo(null);
      loadData();
    } catch (error) {
      console.error('Error sending memo to foundation:', error);
      toast({ title: 'Gagal mengirim memo ke Yayasan', description: 'Coba lagi beberapa saat.', variant: 'destructive' });
    }
  };

  const handleDuplicate = async (memo: MemoData) => {
    const ok = await confirm({
      title: 'Duplikasi memo?',
      description: `Salinan baru dari "${memo.memo_number}" akan dibuat dengan status Draft.`,
      confirmLabel: 'Duplikasi',
    });
    if (!ok) return;
    try {
      const copyPayload: Partial<MemoData> = {
        ...memo,
        memo_number: `${memo.memo_number} (Copy)`,
        document_title: memo.document_title || 'MEMO INTERNAL',
        status: 'draft',
        date: new Date().toISOString().split('T')[0]
      };
      delete copyPayload.id;
      await saveMemo(copyPayload);
      toast({ title: 'Memo diduplikasi', variant: 'success' });
      setSelectedMemo(null);
      loadData();
    } catch (error) {
      console.error('Error duplicating memo:', error);
      toast({ title: 'Gagal menduplikasi memo', description: 'Coba lagi beberapa saat.', variant: 'destructive' });
    }
  };

  const generatePDF = async (memo: MemoData) => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.width;

      const loadImage = (url?: string): Promise<HTMLImageElement | null> => {
        return new Promise((resolve) => {
          if (!url || url.trim() === '') {
            resolve(null);
            return;
          }
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = url;
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
        });
      };

      const [imgLogoLeft, imgLogoRight, imgMudirStamp, imgMudirSig, imgStamp, imgSig] = await Promise.all([
        loadImage(memo.logo_left_url),
        loadImage(memo.logo_right_url),
        loadImage(memo.mudir_stamp_url),
        loadImage(memo.mudir_signature_url),
        loadImage(memo.stamp_url),
        loadImage(memo.signature_url)
      ]);

      const drawImage = (img: HTMLImageElement | null, x: number, y: number, w: number, h: number) => {
        if (!img) return;
        try {
          doc.addImage(img, 'PNG', x, y, w, h);
        } catch (e) {
          console.warn('PDF image draw error:', e);
        }
      };

      // Posisi stempel & tanda tangan dalam satu kolom tanda tangan:
      // stempel (30mm) di kiri, TTD di kanan (sedikit menimpa tepi kanan stempel bila keduanya ada).
      const getPairOffsets = (
        stampImg: HTMLImageElement | null,
        sigImg: HTMLImageElement | null,
        centerX: number,
        stampW: number = 30,
        sigW: number = 28
      ) => ({
        stamp: stampImg && sigImg ? centerX - 26 : centerX - stampW / 2,
        sig: stampImg && sigImg ? centerX - 3 : centerX - sigW / 2,
      });

      // Kop Surat — mengikuti lembaga pembuat memo (lihat config/memoLetterhead.ts)
      const kop = resolveMemoLetterhead(memo);
      drawImage(imgLogoLeft, 15, 12, 22, 22);
      drawImage(imgLogoRight, pageWidth - 37, 12, 22, 22);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text(kop.line1, pageWidth / 2, 15, { align: 'center' });
      doc.setFontSize(13);
      doc.text(kop.line2, pageWidth / 2, 22, { align: 'center' });
      doc.setFontSize(11);
      doc.text(kop.line3, pageWidth / 2, 28, { align: 'center' });
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text(kop.address, pageWidth / 2, 33, { align: 'center' });
      doc.text(kop.contact, pageWidth / 2, 37, { align: 'center' });

      // Double Line Border
      doc.setLineWidth(0.5);
      doc.line(15, 40, pageWidth - 15, 40);
      doc.setLineWidth(0.2);
      doc.line(15, 41, pageWidth - 15, 41);

      // Title Section
      doc.setFontSize(10);
      doc.setFont('helvetica', 'italic');
      doc.text(kop.bismillah, pageWidth / 2, 48, { align: 'center' });

      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(memo.document_title || kop.titleFallback, pageWidth / 2, 55, { align: 'center' });
      doc.line(pageWidth / 2 - 25, 56, pageWidth / 2 + 25, 56);

      // Meta Info
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      let currentY = 65;

      const dateFormattedDoc = new Date(memo.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      
      doc.text('Nomor', 20, currentY);
      doc.text(': ' + memo.memo_number, 45, currentY);
      doc.text('Perihal', 20, currentY + 6);
      doc.text(': ' + memo.subject, 45, currentY + 6);

      currentY += 15;
      
      if (memo.show_from_to !== false) {
        doc.setDrawColor(0);
        doc.rect(20, currentY, pageWidth - 40, 15);
        doc.text('Dari', 25, currentY + 6);
        doc.text(': ' + memo.from, 50, currentY + 6);
        doc.text('Kepada', 25, currentY + 11);
        doc.text(': ' + memo.to, 50, currentY + 11);
        currentY += 25;
      } else {
        currentY += 10;
      }
      
      const bodyOpening = memo.opening || `Semoga Allah selalu memberikan perlindungan kepada kita semua untuk selalu istiqomah di atas jalan-Nya.\nBersama dengan memo ini menyampaikan jam tambahan Guru, Jam mengajar guru sebagai berikut :`;
      const splitText = doc.splitTextToSize(bodyOpening, pageWidth - 40);
      doc.text(splitText, 20, currentY);

      currentY += splitText.length * 5 + 5;

      if (memo.tables && memo.tables.length > 0) {
        for (const table of memo.tables) {
          if (table.title) {
            doc.setFont('helvetica', 'bold');
            doc.text(table.title, pageWidth / 2, currentY, { align: 'center' });
            currentY += 6;
          }

          autoTable(doc, {
            startY: currentY,
            head: [table.headers],
            body: table.rows,
            theme: 'grid',
            headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', lineWidth: 0.1, lineColor: [0, 0, 0] },
            styles: { fontSize: 9, cellPadding: 2, textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.1 },
            margin: { left: 20, right: 20 }
          });
          currentY = (doc as any).lastAutoTable.finalY + 10;
        }
      }

      const closingText = memo.description || `Semoga Allah Subhanahu wa ta’ala memberikan nikmat hidayah untuk senantiasa memperbaiki keikhlasan dalam setiap amalan kita.`;
      const splitClosing = doc.splitTextToSize(closingText, pageWidth - 40);
      
      const hasNumberedList = /^\d+\./.test(closingText.trim());
      if (hasNumberedList) {
        doc.setFont('courier', 'normal');
        const lines = closingText.split('\n');
        lines.forEach((line) => {
          if (line.trim()) {
            doc.text(line, 20, currentY);
            currentY += 5;
          }
        });
        doc.setFont('helvetica', 'normal');
        currentY += 10;
      } else {
        doc.text(splitClosing, 20, currentY);
        currentY += splitClosing.length * 5 + 15;
      }

      const sigY = currentY + 14;
      const STAMP_SIZE = 30; // 30 mm
      const SIG_W = 28;
      const SIG_H = 18;

      if (memo.show_mudir === true) {
        // DUAL SIGNATURE
        const leftX = 50;
        const rightX = pageWidth - 70;

        doc.text("Mengetahui,", leftX, currentY, { align: 'center' });
        doc.text("Mudir", leftX, currentY + 6, { align: 'center' });

        // Stempel 30mm di kiri · tanda tangan di kanan
        const mudirPairX = getPairOffsets(imgMudirStamp, imgMudirSig, leftX, STAMP_SIZE, SIG_W);
        drawImage(imgMudirStamp, mudirPairX.stamp, sigY, STAMP_SIZE, STAMP_SIZE);
        drawImage(imgMudirSig,   mudirPairX.sig,   sigY + 5, SIG_W, SIG_H);

        doc.text(`Pangkalpinang, ${dateFormattedDoc}`, rightX, currentY, { align: 'center' });
        doc.text(memo.signatory_role, rightX, currentY + 6, { align: 'center' });

        const penandatanganPairX = getPairOffsets(imgStamp, imgSig, rightX, STAMP_SIZE, SIG_W);
        drawImage(imgStamp, penandatanganPairX.stamp, sigY, STAMP_SIZE, STAMP_SIZE);
        drawImage(imgSig,   penandatanganPairX.sig,   sigY + 5, SIG_W, SIG_H);

        // Jarak nama dinamis merenggang mengikuti ukuran stempel 30mm
        const nameY = sigY + STAMP_SIZE + 6;
        doc.setFont('helvetica', 'bold');
        doc.text(memo.mudir_name || '...................................', leftX, nameY, { align: 'center' });
        doc.text(memo.signatory_name || '...', rightX, nameY, { align: 'center' });
      } else {
        // SINGLE SIGNATURE — stempel 30mm kiri, TTD kanan berdampingan & sedikit overlap
        const centerX = pageWidth / 2 + 20;
        const singlePairX = getPairOffsets(imgStamp, imgSig, centerX, STAMP_SIZE, SIG_W);

        doc.text(`Pangkalpinang, ${dateFormattedDoc}`, centerX, currentY, { align: 'center' });
        doc.text(memo.signatory_role, centerX, currentY + 6, { align: 'center' });

        drawImage(imgStamp, singlePairX.stamp, sigY, STAMP_SIZE, STAMP_SIZE);
        drawImage(imgSig,   singlePairX.sig,   sigY + 5, SIG_W, SIG_H);

        // Jarak nama dinamis merenggang mengikuti ukuran stempel 30mm
        const nameY = sigY + STAMP_SIZE + 6;
        doc.setFont('helvetica', 'bold');
        doc.text(memo.signatory_name || '...', centerX, nameY, { align: 'center' });
      }

      doc.save(`Memo-${(memo.memo_number || 'Internal').replace(/\//g, '-')}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast({ title: 'Gagal mengunduh PDF', variant: 'destructive' });
    }
  };

  const generateExcel = (memo: MemoData) => {
    try {
      const wb = XLSX.utils.book_new();
      const rows: any[][] = [];
      
      rows.push([memo.document_title || 'MEMO INTERNAL']);
      rows.push([`Nomor: ${memo.memo_number || '-'}`]);
      rows.push([]);

      if (memo.show_from_to !== false) {
        rows.push([`Dari:`, memo.from || '-']);
        rows.push([`Kepada:`, memo.to || '-']);
      }
      rows.push([`Perihal:`, memo.subject || '-']);
      rows.push([`Tanggal:`, memo.date ? new Date(memo.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-']);
      rows.push([]);

      if (memo.opening) {
        rows.push([memo.opening]);
        rows.push([]);
      }

      rows.push([`Isi Memo / Keterangan:`]);
      rows.push([memo.description || '-']);
      rows.push([]);

      if (memo.tables && memo.tables.length > 0) {
        memo.tables.forEach((table) => {
          if (table.title) {
            rows.push([table.title]);
          }
          if (table.headers && table.headers.length > 0) {
            rows.push(table.headers);
          }
          if (table.rows && table.rows.length > 0) {
            table.rows.forEach(r => {
              rows.push(r);
            });
          }
          rows.push([]);
        });
      }

      rows.push([]);
      if (memo.show_mudir === true) {
        rows.push([`Mengetahui,`, ``, ``, ``, `Pangkalpinang, ${memo.date ? new Date(memo.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}`]);
        rows.push([`Mudir`, ``, ``, ``, memo.signatory_role || '']);
        rows.push([]);
        rows.push([]);
        rows.push([memo.mudir_name || '...................................', ``, ``, ``, memo.signatory_name || '']);
      } else {
        rows.push([``, ``, ``, ``, `Pangkalpinang, ${memo.date ? new Date(memo.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}`]);
        rows.push([``, ``, ``, ``, memo.signatory_role || '']);
        rows.push([]);
        rows.push([]);
        rows.push([``, ``, ``, ``, memo.signatory_name || '']);
      }

      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [{ wch: 25 }, { wch: 40 }];

      XLSX.utils.book_append_sheet(wb, ws, 'Memo Detail');
      XLSX.writeFile(wb, `Memo-${(memo.memo_number || 'Internal').replace(/\//g, '-')}.xlsx`);
    } catch (error) {
      console.error('Error generating Excel:', error);
      toast({ title: 'Gagal membuat file Excel', variant: 'destructive' });
    }
  };

  const columns = useMemo<DataTableColumn<MemoData>[]>(
    () => [
      {
        key: 'no',
        header: 'No',
        className: 'w-8 font-mono text-xs text-muted-foreground',
        cell: (_memo, index) => index + 1,
      },
      {
        key: 'number',
        header: 'Nomor Memo',
        className: 'whitespace-nowrap font-mono text-xs font-semibold text-slate-700 dark:text-slate-200',
        cell: (memo) => memo.memo_number || '-',
      },
      {
        key: 'institution',
        header: 'Lembaga',
        cell: (memo) => (
          <StatusBadge tone="neutral" dot={false} className="uppercase tracking-wide">
            {getMemoInstitutionCode(memo)}
          </StatusBadge>
        ),
      },
      {
        key: 'type',
        header: 'Jenis',
        cell: (memo) => (
          <StatusBadge tone="primary" dot={false} className="uppercase tracking-wide">
            {memo.document_title || 'MEMO INTERNAL'}
          </StatusBadge>
        ),
      },
      {
        key: 'subject',
        header: 'Perihal',
        className: 'max-w-[200px]',
        cell: (memo) => (
          <span className="line-clamp-1 font-semibold text-slate-800 dark:text-white">
            {memo.subject || 'Tanpa Perihal'}
          </span>
        ),
      },
      {
        key: 'from',
        header: 'Dari',
        className: 'whitespace-nowrap text-xs text-slate-600 dark:text-slate-400',
        cell: (memo) =>
          memo.show_from_to !== false ? memo.from || '-' : <span className="text-slate-300">—</span>,
      },
      {
        key: 'to',
        header: 'Kepada',
        className: 'max-w-[160px] text-xs text-slate-600 dark:text-slate-400',
        cell: (memo) => (
          <span className="line-clamp-1">
            {memo.show_from_to !== false ? memo.to || '-' : <span className="text-slate-300">—</span>}
          </span>
        ),
      },
      {
        key: 'date',
        header: 'Tanggal',
        className: 'whitespace-nowrap text-xs text-slate-500 dark:text-slate-400',
        cell: (memo) =>
          memo.date
            ? new Date(memo.date).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : '-',
      },
      {
        key: 'status',
        header: 'Status',
        cell: (memo) => (
          <StatusBadge
            tone={
              memo.status === 'sent_to_foundation'
                ? 'info'
                : memo.status === 'final'
                  ? 'success'
                  : 'warning'
            }
          >
            {memo.status === 'sent_to_foundation'
              ? 'Terkirim'
              : memo.status === 'final'
                ? 'Final'
                : 'Draft'}
          </StatusBadge>
        ),
      },
    ],
    [],
  );

  return (
    <PageShell>
      <PageHeader
        title="Surat Memo Internal"
        description="Kelola dan terbitkan memo resmi, surat edaran, dan surat keterangan lembaga At-Tauhid. Kop surat tiap memo mengikuti lembaga pembuatnya."
        icon={FileText}
        meta={
          <>
            <StatusBadge tone="neutral" dot={false}>
              {filteredMemos.length} memo
            </StatusBadge>
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {scope.label}
            </span>
          </>
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={loadData} className="gap-2" title="Muat ulang data">
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Muat ulang
            </Button>
            <Button onClick={() => navigate('/memos/new')} className="gap-2">
              <Plus className="h-4 w-4" />
              Buat Memo Baru
            </Button>
          </>
        }
      />

      <FilterBar>
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Cari berdasarkan Nomor Memo, Perihal, Dari, Kepada..."
          ariaLabel="Cari memo"
        />
      </FilterBar>

      <SectionCard contentClassName="p-3 md:p-4">
        <DataTable
          data={filteredMemos}
          columns={columns}
          loading={isLoading}
          loadingRows={6}
          getRowKey={(memo) => memo.id}
          onRowClick={(memo) => setSelectedMemo(selectedMemo?.id === memo.id ? null : memo)}
          rowClassName={(memo) =>
            selectedMemo?.id === memo.id ? 'bg-emerald-50 dark:bg-emerald-950/30' : undefined
          }
          emptyTitle={searchTerm ? 'Tidak ada memo yang cocok' : 'Belum ada memo internal'}
          emptyDescription={
            searchTerm
              ? 'Coba ubah kata kunci pencarian.'
              : 'Mulai dengan membuat dokumen memo pertama.'
          }
          emptyIcon={FileText}
          emptyAction={
            !searchTerm ? (
              <Button onClick={() => navigate('/memos/new')} className="gap-2">
                <Plus className="h-4 w-4" />
                Buat Memo
              </Button>
            ) : undefined
          }
          pageSize={25}
          ariaLabel="Daftar memo internal"
          footer={
            filteredMemos.length > 0 ? (
              <div className="border-t pt-2 text-[11px] text-muted-foreground">
                Menampilkan {filteredMemos.length} dari {memos.length} memo
                {selectedMemo && (
                  <span className="ml-2 font-semibold text-emerald-600">· 1 memo dipilih</span>
                )}
              </div>
            ) : undefined
          }
          toolbar={
            filteredMemos.length > 0 ? (
              <div className="flex flex-col gap-2 rounded-xl border bg-muted/40 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                {/* Info memo terpilih */}
            <div className="flex-1 min-w-0">
              {selectedMemo ? (
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                    {selectedMemo.memo_number} — {selectedMemo.subject || 'Tanpa Perihal'}
                  </span>
                  <button
                    onClick={() => setSelectedMemo(null)}
                    className="text-[10px] text-slate-400 hover:text-slate-600 flex-shrink-0"
                    title="Batalkan pilihan"
                  >✕</button>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400 italic">Pilih baris memo untuk mengaktifkan aksi</span>
              )}
            </div>

            {/* Tombol aksi */}
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                onClick={() => selectedMemo && generatePDF(selectedMemo)}
                disabled={!selectedMemo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-30 disabled:cursor-not-allowed text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                title="Download PDF"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">PDF</span>
              </button>
              <button
                onClick={() => selectedMemo && generateExcel(selectedMemo)}
                disabled={!selectedMemo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-30 disabled:cursor-not-allowed text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                title="Download Excel"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Excel</span>
              </button>
              <button
                onClick={() => selectedMemo && handleDuplicate(selectedMemo)}
                disabled={!selectedMemo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-30 disabled:cursor-not-allowed text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
                title="Duplikasi"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Duplikasi</span>
              </button>
              <button
                onClick={() => selectedMemo && selectedMemo.status !== 'sent_to_foundation' && handleSendToFoundation(selectedMemo)}
                disabled={!selectedMemo || selectedMemo.status === 'sent_to_foundation'}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-30 disabled:cursor-not-allowed text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                title="Kirim ke Yayasan"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
              <div className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />
              <button
                onClick={() => selectedMemo && navigate(`/memos/edit/${selectedMemo.id}`)}
                disabled={!selectedMemo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-30 disabled:cursor-not-allowed text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                title="Edit"
              >
                <Edit className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Edit</span>
              </button>
              <button
                onClick={() => selectedMemo && handleDelete(selectedMemo.id, selectedMemo.memo_number)}
                disabled={!selectedMemo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-30 disabled:cursor-not-allowed text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                title="Hapus"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hapus</span>
              </button>
            </div>
              </div>
            ) : undefined
          }
        />
      </SectionCard>
    </PageShell>
  );
};

export default MemoListPage;
