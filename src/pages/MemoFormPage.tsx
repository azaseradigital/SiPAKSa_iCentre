import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  Save, 
  ChevronLeft, 
  Plus, 
  Trash2, 
  Download, 
  FileText, 
  X, 
  GripVertical, 
  Upload, 
  Image as ImageIcon, 
  Send, 
  FileSpreadsheet,
  Eye,
  PenTool,
  Columns,
  Sparkles,
  CheckCircle2,
  Building2,
  ShieldAlert,
  Calendar,
  UserCheck
} from 'lucide-react';
import { MemoData, MemoTable } from '../types/memo';
import { getMemoById, saveMemo } from '../services/giatLaporFirebaseService';
import { useAuth } from '@/contexts/AuthContext';
import { userRoleValues, isStaffAdminValue } from '@/lib/roleMatch';
import { getMemoScope, canViewMemo } from '@/lib/memoScope';
import {
  MEMO_INSTITUTION_OPTIONS,
  getMemoLetterhead,
  getMemoInstitutionCode,
  resolveMemoLetterhead,
  normalizeInstitutionCodes,
  LEGACY_MEMO_INSTITUTION,
  type MemoInstitutionCode,
  type MemoLetterhead,
} from '../config/memoLetterhead';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useToast } from '@/components/ui/use-toast';

export const MemoFormPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const { toast } = useToast();

  // Lembaga pembuat memo diambil dari profil akun (kolom institution / assigned
  // lembaga). Admin/TU boleh memilih lembaga mana pun; pejabat lembaga lain hanya
  // diberi pilihan lembaganya sendiri supaya kop surat tidak tertukar.
  const {
    role, position, roles, positions,
    institution: authInstitution, assignedLembaga,
  } = useAuth();
  const isPanitiaAdmin = isStaffAdminValue(userRoleValues({ role, position, roles, positions }));
  const scope = getMemoScope({
    role, position, roles, positions, institution: authInstitution, assignedLembaga,
  });
  const myInstitutions = normalizeInstitutionCodes(
    [authInstitution ?? '', assignedLembaga ?? ''].filter(Boolean)
  );
  const institutionChoices: MemoInstitutionCode[] =
    isPanitiaAdmin || myInstitutions.length === 0
      ? MEMO_INSTITUTION_OPTIONS.map(o => o.code)
      : myInstitutions;

  // View Mode: 'editor' | 'preview' | 'split'
  const [viewMode, setViewMode] = useState<'editor' | 'preview' | 'split'>('editor');
  const [isKopOpen, setIsKopOpen] = useState(false);

  const [formData, setFormData] = useState<MemoData>({
    id: '',
    user_id: 'user_current',
    institution: '',
    memo_number: `61/MEMO/MTA/${new Date().getMonth() + 1}/${new Date().getFullYear()}`,
    document_title: 'MEMO INTERNAL',
    subject: '',
    from: 'Kepala MTA',
    to: 'Pengurus Yayasan At-Tauhid',
    show_from_to: true,
    show_mudir: false,
    date: new Date().toISOString().split('T')[0],
    tables: [],
    opening: '',
    description: '',
    signatory_name: '',
    signatory_role: 'Kepala MTA At-Tauhid',
    mudir_signature_url: '',
    mudir_stamp_url: '',
    mudir_name: '',
    status: 'draft'
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  /** Kop aktif memo ini: default lembaga pembuat + suntingan yang tersimpan. */
  const kop = resolveMemoLetterhead(formData);
  /** Memo dibuka lewat URL tapi bukan milik lembaga akun ini. */
  const outOfScope = Boolean(formData.id) && !canViewMemo(formData, scope);

  const autoMemoNumber = (code: string) =>
    `61/MEMO/${code || LEGACY_MEMO_INSTITUTION}/${new Date().getMonth() + 1}/${new Date().getFullYear()}`;

  const handleInstitutionChange = (code: string) => {
    setFormData(prev => {
      const autoNumbers = MEMO_INSTITUTION_OPTIONS.map(o => autoMemoNumber(o.code));
      const numberUntouched = autoNumbers.includes(prev.memo_number || '');
      const fromUntouched = !prev.from || prev.from === 'Kepala MTA';
      const roleUntouched = !prev.signatory_role || prev.signatory_role === 'Kepala MTA At-Tauhid';
      return {
        ...prev,
        institution: code,
        letterhead: undefined,
        memo_number: numberUntouched ? autoMemoNumber(code) : prev.memo_number,
        from: fromUntouched ? `Kepala ${code}` : prev.from,
        signatory_role: roleUntouched ? `Kepala ${code} At-Tauhid` : prev.signatory_role,
      };
    });
  };

  /** Menyimpan SUNTINGAN kop per memo; kolom yang tidak diubah tetap ikut default lembaga. */
  const handleKopFieldChange = (field: keyof MemoLetterhead, value: string) => {
    setFormData(prev => ({
      ...prev,
      letterhead: { ...(prev.letterhead ?? getMemoLetterhead(prev.institution)), [field]: value },
    }));
  };

  useEffect(() => {
    if (isEdit && id) {
      loadMemo(id);
    }
  }, [id]);

  // Memo baru: lembaga pembuat diambil dari profil akun begitu auth siap.
  useEffect(() => {
    if (isEdit || formData.institution) return;
    const [first] = institutionChoices;
    if (!first) return;
    setFormData(prev => ({
      ...prev,
      institution: first,
      memo_number:
        prev.memo_number === autoMemoNumber(LEGACY_MEMO_INSTITUTION)
          ? autoMemoNumber(first)
          : prev.memo_number,
      from: prev.from === 'Kepala MTA' && first !== 'MTA' ? `Kepala ${first}` : prev.from,
      signatory_role:
        prev.signatory_role === 'Kepala MTA At-Tauhid' && first !== 'MTA'
          ? `Kepala ${first} At-Tauhid`
          : prev.signatory_role,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, formData.institution, institutionChoices.join('|')]);

  const loadMemo = async (memoId: string) => {
    setIsLoading(true);
    try {
      const data = await getMemoById(memoId);
      if (data) {
        setFormData({
          ...data,
          document_title: data.document_title || 'MEMO INTERNAL',
          show_from_to: data.show_from_to !== false,
          show_mudir: data.show_mudir === true,
          tables: data.tables || []
        });
      }
    } catch (error) {
      console.error('Error loading memo:', error);
      toast({ title: 'Gagal memuat data memo', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddTable = () => {
    const newTable: MemoTable = {
      id: `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      title: '',
      headers: ['Nama Guru', 'Jam Tambahan'],
      rows: [['', '']]
    };
    setFormData(prev => ({
      ...prev,
      tables: [...prev.tables, newTable]
    }));
  };

  const handleRemoveTable = (tableId: string) => {
    setFormData(prev => ({
      ...prev,
      tables: prev.tables.filter(t => t.id !== tableId)
    }));
  };

  const handleTableChange = (tableId: string, field: keyof MemoTable, value: any) => {
    setFormData(prev => ({
      ...prev,
      tables: prev.tables.map(t => t.id === tableId ? { ...t, [field]: value } : t)
    }));
  };

  const handleHeaderChange = (tableId: string, hIdx: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      tables: prev.tables.map(t => {
        if (t.id === tableId) {
          const newHeaders = [...t.headers];
          newHeaders[hIdx] = value;
          return { ...t, headers: newHeaders };
        }
        return t;
      })
    }));
  };

  const handleAddColumn = (tableId: string) => {
    setFormData(prev => ({
      ...prev,
      tables: prev.tables.map(t => {
        if (t.id === tableId) {
          return {
            ...t,
            headers: [...t.headers, 'Kolom Baru'],
            rows: t.rows.map(row => [...row, ''])
          };
        }
        return t;
      })
    }));
  };

  const handleRemoveColumn = (tableId: string, colIndex: number) => {
    setFormData(prev => ({
      ...prev,
      tables: prev.tables.map(t => {
        if (t.id === tableId) {
          return {
            ...t,
            headers: t.headers.filter((_, idx) => idx !== colIndex),
            rows: t.rows.map(row => row.filter((_, idx) => idx !== colIndex))
          };
        }
        return t;
      })
    }));
  };

  const handleAddRow = (tableId: string) => {
    setFormData(prev => ({
      ...prev,
      tables: prev.tables.map(t => {
        if (t.id === tableId) {
          const newRow = new Array(t.headers.length).fill('');
          return { ...t, rows: [...t.rows, newRow] };
        }
        return t;
      })
    }));
  };

  const handleRemoveRow = (tableId: string, rowIndex: number) => {
    setFormData(prev => ({
      ...prev,
      tables: prev.tables.map(t => {
        if (t.id === tableId) {
          return { ...t, rows: t.rows.filter((_, idx) => idx !== rowIndex) };
        }
        return t;
      })
    }));
  };

  const handleRowDataChange = (tableId: string, rowIndex: number, colIndex: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      tables: prev.tables.map(t => {
        if (t.id === tableId) {
          const newRows = [...t.rows];
          newRows[rowIndex] = [...newRows[rowIndex]];
          newRows[rowIndex][colIndex] = value;
          return { ...t, rows: newRows };
        }
        return t;
      })
    }));
  };

  const compressImage = (file: File, maxWidth = 400, maxHeight = 400): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const rawBase64 = e.target?.result as string;
        if (!rawBase64) {
          resolve('');
          return;
        }

        const img = new Image();
        img.src = rawBase64;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawBase64);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/png');
          resolve(compressed);
        };
        img.onerror = () => resolve(rawBase64);
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  };

  const handleImageUpload = async (file: File, type: 'logo_left' | 'logo_right' | 'signature' | 'stamp' | 'mudir_signature' | 'mudir_stamp') => {
    try {
      const compressedBase64 = await compressImage(file, 400, 400);
      setFormData(prev => ({
        ...prev,
        [`${type}_url`]: compressedBase64
      }));
    } catch (error) {
      console.error('Error compressing image:', error);
    }
  };

  const ensureCompressedBase64 = (base64Str?: string, maxWidth = 300, maxHeight = 300): Promise<string> => {
    return new Promise((resolve) => {
      if (!base64Str || !base64Str.startsWith('data:image')) {
        resolve(base64Str || '');
        return;
      }

      if (base64Str.length < 100000) {
        resolve(base64Str);
        return;
      }

      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(base64Str.substring(0, 80000));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/png');
        resolve(compressed);
      };
      img.onerror = () => resolve('');
    });
  };

  const handleSaveInternal = async (targetStatus: 'draft' | 'final' | 'sent_to_foundation' = 'draft') => {
    if (!formData.memo_number || !formData.subject) {
      toast({ title: 'Nomor Memo dan Perihal wajib diisi', variant: 'destructive' });
      return;
    }

    setIsSaving(true);
    try {
      const [logoLeft, logoRight, sig, stamp, mudirSig, mudirStamp] = await Promise.all([
        ensureCompressedBase64(formData.logo_left_url),
        ensureCompressedBase64(formData.logo_right_url),
        ensureCompressedBase64(formData.signature_url),
        ensureCompressedBase64(formData.stamp_url),
        ensureCompressedBase64(formData.mudir_signature_url),
        ensureCompressedBase64(formData.mudir_stamp_url)
      ]);

      const payload: Partial<MemoData> = {
        ...formData,
        // Lembaga = pemilik kop sekaligus penentu siapa yang boleh melihat memo.
        institution: formData.institution || institutionChoices[0] || LEGACY_MEMO_INSTITUTION,
        logo_left_url: logoLeft,
        logo_right_url: logoRight,
        signature_url: sig,
        stamp_url: stamp,
        mudir_signature_url: mudirSig,
        mudir_stamp_url: mudirStamp,
        status: targetStatus
      };
      if (isEdit && id) {
        payload.id = id;
      } else {
        delete payload.id;
      }

      const savedId = await saveMemo(payload);
      toast({ title: `Memo berhasil disimpan sebagai ${targetStatus.toUpperCase()}` });
      // Jika buat baru, redirect ke halaman edit dengan ID yang baru dibuat
      if (!isEdit && savedId) {
        navigate(`/memos/edit/${savedId}`, { replace: true });
      }
      // Jika sudah edit, tetap di halaman ini (tidak navigate)
    } catch (error: any) {
      console.error('Error saving memo:', error);
      toast({ title: 'Gagal menyimpan memo', description: error?.message || String(error), variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const generatePDF = async () => {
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
        loadImage(formData.logo_left_url),
        loadImage(formData.logo_right_url),
        loadImage(formData.mudir_stamp_url),
        loadImage(formData.mudir_signature_url),
        loadImage(formData.stamp_url),
        loadImage(formData.signature_url)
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

      // Header / Kop Surat — mengikuti lembaga pembuat memo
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
      doc.text(formData.document_title || kop.titleFallback, pageWidth / 2, 55, { align: 'center' });
      doc.line(pageWidth / 2 - 25, 56, pageWidth / 2 + 25, 56);

      // Meta Info
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      let currentY = 65;

      const dateFormattedDoc = new Date(formData.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      
      doc.text('Nomor', 20, currentY);
      doc.text(': ' + formData.memo_number, 45, currentY);
      doc.text('Perihal', 20, currentY + 6);
      doc.text(': ' + formData.subject, 45, currentY + 6);

      currentY += 15;
      
      if (formData.show_from_to !== false) {
        doc.setDrawColor(0);
        doc.rect(20, currentY, pageWidth - 40, 15);
        doc.text('Dari', 25, currentY + 6);
        doc.text(': ' + formData.from, 50, currentY + 6);
        doc.text('Kepada', 25, currentY + 11);
        doc.text(': ' + formData.to, 50, currentY + 11);
        currentY += 25;
      } else {
        currentY += 10;
      }
      
      const bodyOpening = formData.opening || `Semoga Allah selalu memberikan perlindungan kepada kita semua untuk selalu istiqomah di atas jalan-Nya.\nBersama dengan memo ini menyampaikan jam tambahan Guru, Jam mengajar guru sebagai berikut :`;
      const splitText = doc.splitTextToSize(bodyOpening, pageWidth - 40);
      doc.text(splitText, 20, currentY);

      currentY += splitText.length * 5 + 5;

      // Render multiple tables
      if (formData.tables && formData.tables.length > 0) {
        for (const table of formData.tables) {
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

      // Closing / Description
      const closingText = formData.description || `Semoga Allah Subhanahu wa ta’ala memberikan nikmat hidayah untuk senantiasa memperbaiki keikhlasan dalam setiap amalan kita.`;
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

      // Signatures Layout
      const sigY = currentY + 16;
      const STAMP_SIZE = 30; // Ukuran stempel standar 30mm
      const SIG_W = 28;
      const SIG_H = 18;

      if (formData.show_mudir) {
        // DUAL SIGNATURE
        const leftX = 50;
        const rightX = pageWidth - 65;

        doc.text("Mengetahui,", leftX, currentY, { align: 'center' });
        doc.text("Mudir", leftX, currentY + 6, { align: 'center' });

        // Stempel 30mm di kiri · tanda tangan di kanan
        const mudirPairX = getPairOffsets(imgMudirStamp, imgMudirSig, leftX, STAMP_SIZE, SIG_W);
        drawImage(imgMudirStamp, mudirPairX.stamp, sigY, STAMP_SIZE, STAMP_SIZE);
        drawImage(imgMudirSig,   mudirPairX.sig,   sigY + 5, SIG_W, SIG_H);

        doc.text(`Pangkalpinang, ${dateFormattedDoc}`, rightX, currentY, { align: 'center' });
        doc.text(formData.signatory_role, rightX, currentY + 6, { align: 'center' });

        // Stempel 30mm + TTD kanan (center pada rightX)
        const penandatanganPairX = getPairOffsets(imgStamp, imgSig, rightX, STAMP_SIZE, SIG_W);
        drawImage(imgStamp, penandatanganPairX.stamp, sigY, STAMP_SIZE, STAMP_SIZE);
        drawImage(imgSig,   penandatanganPairX.sig,   sigY + 5, SIG_W, SIG_H);

        // Jarak nama dinamis merenggang mengikuti ukuran stempel 30mm
        const nameY = sigY + STAMP_SIZE + 6;
        doc.setFont('helvetica', 'bold');
        doc.text(formData.mudir_name || '...................................', leftX, nameY, { align: 'center' });
        doc.text(formData.signatory_name || '...', rightX, nameY, { align: 'center' });
      } else {
        // SINGLE SIGNATURE — stempel 30mm kiri, TTD kanan berdampingan & sedikit overlap
        const centerX = pageWidth / 2 + 20; // geser sedikit ke kanan agar balance
        const singlePairX = getPairOffsets(imgStamp, imgSig, centerX, STAMP_SIZE, SIG_W);

        doc.text(`Pangkalpinang, ${dateFormattedDoc}`, centerX, currentY, { align: 'center' });
        doc.text(formData.signatory_role, centerX, currentY + 6, { align: 'center' });

        // Stempel 30mm & TTD
        drawImage(imgStamp, singlePairX.stamp, sigY, STAMP_SIZE, STAMP_SIZE);
        drawImage(imgSig,   singlePairX.sig,   sigY + 5, SIG_W, SIG_H);

        // Jarak nama dinamis merenggang mengikuti ukuran stempel 30mm
        const nameY = sigY + STAMP_SIZE + 6;
        doc.setFont('helvetica', 'bold');
        doc.text(formData.signatory_name || '...', centerX, nameY, { align: 'center' });
      }

      doc.save(`Memo-${(formData.memo_number || 'Internal').replace(/\//g, '-')}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast({ title: 'Gagal mengunduh PDF', variant: 'destructive' });
    }
  };

  const generateExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      const rows: any[][] = [];
      
      rows.push([formData.document_title || 'MEMO INTERNAL']);
      rows.push([`Nomor: ${formData.memo_number || '-'}`]);
      rows.push([]);

      if (formData.show_from_to !== false) {
        rows.push([`Dari:`, formData.from || '-']);
        rows.push([`Kepada:`, formData.to || '-']);
      }
      rows.push([`Perihal:`, formData.subject || '-']);
      rows.push([`Tanggal:`, formData.date ? new Date(formData.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-']);
      rows.push([]);

      if (formData.opening) {
        rows.push([formData.opening]);
        rows.push([]);
      }

      rows.push([`Isi Memo / Keterangan:`]);
      rows.push([formData.description || '-']);
      rows.push([]);

      if (formData.tables && formData.tables.length > 0) {
        formData.tables.forEach((table) => {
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
      if (formData.show_mudir) {
        rows.push([`Mengetahui,`, ``, ``, ``, `Pangkalpinang, ${formData.date ? new Date(formData.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}`]);
        rows.push([`Mudir`, ``, ``, ``, formData.signatory_role || '']);
        rows.push([]);
        rows.push([]);
        rows.push([formData.mudir_name || '...................................', ``, ``, ``, formData.signatory_name || '']);
      } else {
        rows.push([``, ``, ``, ``, `Pangkalpinang, ${formData.date ? new Date(formData.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : ''}`]);
        rows.push([``, ``, ``, ``, formData.signatory_role || '']);
        rows.push([]);
        rows.push([]);
        rows.push([``, ``, ``, ``, formData.signatory_name || '']);
      }

      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [{ wch: 25 }, { wch: 40 }];

      XLSX.utils.book_append_sheet(wb, ws, 'Memo Detail');
      XLSX.writeFile(wb, `Memo-${(formData.memo_number || 'Internal').replace(/\//g, '-')}.xlsx`);
    } catch (error) {
      console.error('Error generating Excel:', error);
      toast({ title: 'Gagal membuat file Excel', variant: 'destructive' });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-emerald-600 border-t-transparent"></div>
        <p className="text-xs font-semibold text-slate-400">Memuat formulir memo...</p>
      </div>
    );
  }

  // Memo punya lembaga lain tidak boleh dibuka/diubah, meski URL-nya diketahui.
  if (outOfScope) {
    return (
      <div className="max-w-lg mx-auto my-16 p-6 text-center bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-1">Memo lembaga lain</h2>
        <p className="text-xs text-slate-500 mb-5">
          Memo “{formData.memo_number || '-'}” dibuat oleh lembaga {getMemoInstitutionCode(formData)}.
          {scope.label}
        </p>
        <button
          onClick={() => navigate('/memos')}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition"
        >
          Kembali ke daftar memo
        </button>
      </div>
    );
  }

  // Component for rendering A4 Paper Sheet Preview
  const PaperSheetPreview = () => (
    <div className="shadow-2xl bg-white rounded-sm border border-slate-300 p-8 md:p-12 space-y-5 font-serif text-slate-900 overflow-hidden min-h-[850px] max-w-4xl mx-auto">
      {/* Kop Surat Header */}
      <div className="flex items-center justify-between border-b-4 border-double border-slate-900 pb-3 relative">
        <div className="w-14 h-14 flex items-center justify-center">
          {formData.logo_left_url ? (
            <img src={formData.logo_left_url} className="w-full h-full object-contain" alt="Logo Kiri" />
          ) : (
            <span className="text-[7.5px] text-slate-300">LOGO L</span>
          )}
        </div>
        <div className="text-center flex-1 px-4">
          <h4 className="text-[10px] font-bold tracking-wider">{kop.line1}</h4>
          <h2 className="text-[12px] font-bold uppercase tracking-wide">{kop.line2}</h2>
          <h3 className="text-[10px] font-bold italic">{kop.line3}</h3>
          <p className="text-[7.5px] mt-1">{kop.address}</p>
          <p className="text-[7.5px] font-bold">{kop.contact}</p>
        </div>
        <div className="w-14 h-14 flex items-center justify-center">
          {formData.logo_right_url ? (
            <img src={formData.logo_right_url} className="w-full h-full object-contain" alt="Logo Kanan" />
          ) : (
            <span className="text-[7.5px] text-slate-300">LOGO R</span>
          )}
        </div>
      </div>

      <div className="text-center pt-2">
        <p className="text-[10px] italic">{kop.bismillah}</p>
        <h1 className="text-lg font-bold underline mt-1 tracking-widest uppercase">{formData.document_title || kop.titleFallback}</h1>
      </div>

      <div className="text-[11px] pt-2 space-y-1">
        <div className="flex">
          <span className="w-16 inline-block font-semibold">Nomor</span>
          <span className="w-3 inline-block">:</span>
          <span className="font-mono">{formData.memo_number || '...'}</span>
        </div>
        <div className="flex">
          <span className="w-16 inline-block font-semibold">Perihal</span>
          <span className="w-3 inline-block">:</span>
          <span className="underline font-bold italic">{formData.subject || '...'}</span>
        </div>
      </div>

      {formData.show_from_to !== false && (
        <div className="border border-slate-900 p-2.5 text-[11px] space-y-1 rounded">
          <div className="flex">
            <span className="w-16 inline-block font-semibold">Dari</span>
            <span className="w-3 inline-block">:</span>
            <span>{formData.from || '...'}</span>
          </div>
          <div className="flex">
            <span className="w-16 inline-block font-semibold">Kepada</span>
            <span className="w-3 inline-block">:</span>
            <span>{formData.to || '...'}</span>
          </div>
        </div>
      )}

      <p className="text-[10.5px] leading-relaxed pt-2 whitespace-pre-line">
        {formData.opening || `Semoga Allah selalu memberikan perlindungan kepada kita semua untuk selalu istiqomah di atas jalan-Nya.\nBersama dengan memo ini menyampaikan jam tambahan Guru, Jam mengajar guru sebagai berikut :`}
      </p>

      {/* Render Tables */}
      <div className="space-y-4 pt-2">
        {formData.tables.map((table, idx) => (
          <div key={idx} className="space-y-1">
            {table.title && (
              <div className="text-center font-bold underline text-[10.5px]">{table.title}</div>
            )}
            <table className="w-full border-collapse border border-slate-900 text-[9.5px]">
              <thead>
                <tr className="bg-slate-50">
                  {table.headers.map((h, hIdx) => (
                    <th key={hIdx} className="border border-slate-900 px-2 py-1 text-center font-bold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="border border-slate-900 px-2 py-1">{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <p className="text-[10.5px] leading-relaxed pt-2 whitespace-pre-line">
        {formData.description || 'Semoga Allah Subhanahu wa ta’ala memberikan nikmat hidayah untuk senantiasa memperbaiki keikhlasan dalam setiap amalan kita.'}
      </p>

      {/* Signatures Layout */}
      <div className={`flex ${formData.show_mudir ? 'justify-between' : 'justify-end'} items-end pt-10 px-6`}>
        {/* Left Side: Mudir (Only if show_mudir is true) */}
        {formData.show_mudir && (
          <div className="text-center space-y-1 relative min-w-[160px]">
            <p className="text-[10.5px] font-bold">Mengetahui,</p>
            <p className="text-[10.5px] font-bold pb-1">Mudir</p>
            {/* Area Stempel (30mm) & TTD Mudir — ruang nama & tanggal otomatis merenggang mengikuti ukuran gambar */}
            <div className="relative my-2 min-h-[30mm] flex items-center justify-center">
              {formData.mudir_stamp_url && (
                <img
                  src={formData.mudir_stamp_url}
                  style={{ width: '30mm', height: '30mm' }}
                  className="object-contain mix-blend-multiply flex-shrink-0 select-none pointer-events-none"
                  alt="Stempel Mudir"
                />
              )}
              {formData.mudir_signature_url && (
                <img
                  src={formData.mudir_signature_url}
                  style={{ height: '22mm', maxWidth: '42mm' }}
                  className={`object-contain mix-blend-multiply flex-shrink-0 select-none pointer-events-none ${formData.mudir_stamp_url ? '-ml-5' : ''}`}
                  alt="Signature Mudir"
                />
              )}
              {!formData.mudir_signature_url && !formData.mudir_stamp_url && (
                <span className="text-[8px] italic text-slate-300 py-6">(Stempel & TTD Mudir)</span>
              )}
            </div>
            <p className="text-[10.5px] font-bold underline pt-1">{formData.mudir_name || '...................................'}</p>
          </div>
        )}

        {/* Right Side: Signatory / Kepala Sekolah (DEFAULT) */}
        <div className="text-center space-y-1 relative min-w-[200px]">
          <p className="text-[10.5px]">Pangkalpinang, {new Date(formData.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <p className="text-[10.5px] font-bold pb-1">{formData.signatory_role}</p>
          {/* Area Stempel (30mm) & TTD — mix-blend-multiply dan merenggang dinamis */}
          <div className="relative my-2 min-h-[30mm] flex items-center justify-center">
            {formData.stamp_url && (
              <img
                src={formData.stamp_url}
                style={{ width: '30mm', height: '30mm' }}
                className="object-contain mix-blend-multiply flex-shrink-0 select-none pointer-events-none"
                alt="Stempel"
              />
            )}
            {formData.signature_url && (
              <img
                src={formData.signature_url}
                style={{ height: '22mm', maxWidth: '42mm' }}
                className={`object-contain mix-blend-multiply flex-shrink-0 select-none pointer-events-none ${formData.stamp_url ? '-ml-5' : ''}`}
                alt="Signature"
              />
            )}
            {!formData.signature_url && !formData.stamp_url && (
              <span className="text-[8px] italic text-slate-300 py-6">(Stempel & Tanda Tangan)</span>
            )}
          </div>
          <p className="text-[10.5px] font-bold underline pt-1">{formData.signatory_name || '...'}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-24 p-3 md:p-6 text-slate-800 dark:text-slate-100">
      {/* Sticky Top Bar */}
      <div className="sticky top-[calc(var(--app-header-h,56px)+8px)] z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/memos')}
            className="p-2 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-base md:text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-600" />
              {isEdit ? 'Edit Surat Memo Internal' : 'Form Pembuat Surat Memo'}
            </h1>
            <p className="text-[11px] text-slate-400">Atur dokumen resmi, isi narasi, dan tanda tangan</p>
          </div>
        </div>

        {/* View Switcher Segmented Control */}
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
          <button
            onClick={() => setViewMode('editor')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
              viewMode === 'editor'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            Editor Form
          </button>

          <button
            onClick={() => setViewMode('preview')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
              viewMode === 'preview'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Pratinjau Kertas
          </button>

          <button
            onClick={() => setViewMode('split')}
            className={`hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
              viewMode === 'split'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm font-bold'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            Split View
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={generatePDF}
            className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200 dark:border-slate-700"
            title="Download PDF"
          >
            <Download className="w-4 h-4 text-rose-500" />
            <span className="hidden sm:inline">PDF</span>
          </button>

          <button
            onClick={generateExcel}
            className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border border-slate-200 dark:border-slate-700"
            title="Download Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">Excel</span>
          </button>

          <button
            onClick={() => handleSaveInternal('sent_to_foundation')}
            disabled={isSaving}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Kirim Yayasan</span>
          </button>

          <button
            onClick={() => handleSaveInternal('draft')}
            disabled={isSaving}
            className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition shadow-md flex items-center gap-1.5 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSaving ? 'Menyimpan...' : 'Simpan Memo'}
          </button>
        </div>
      </div>

      {/* Main Content Layout */}
      {viewMode === 'preview' && (
        <div className="py-4">
          <PaperSheetPreview />
        </div>
      )}

      {(viewMode === 'editor' || viewMode === 'split') && (
        <div className={viewMode === 'split' ? 'grid grid-cols-1 lg:grid-cols-12 gap-8' : 'max-w-3xl mx-auto space-y-6'}>
          {/* Form Editor */}
          <div className={viewMode === 'split' ? 'lg:col-span-7 space-y-6' : 'space-y-6'}>
            
            {/* Card 1: Informasi Dokumen & Perihal */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-700">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-xl">
                  <FileText className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-800 dark:text-white">Informasi Surat</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Judul Dokumen Surat</label>
                  <input
                    type="text"
                    value={formData.document_title}
                    onChange={(e) => setFormData(prev => ({ ...prev, document_title: e.target.value }))}
                    placeholder="MEMO INTERNAL / SURAT EDARAN"
                    className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500">Nomor Surat Memo</label>
                  <input
                    type="text"
                    value={formData.memo_number}
                    onChange={(e) => setFormData(prev => ({ ...prev, memo_number: e.target.value }))}
                    placeholder="61/MEMO/MTA/11/2026"
                    className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-mono font-bold"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-slate-500">Perihal / Subjek Surat *</label>
                  <input
                    type="text"
                    value={formData.subject}
                    onChange={(e) => setFormData(prev => ({ ...prev, subject: e.target.value }))}
                    placeholder="Contoh: Jam Tambahan Mengajar Guru Tahfidz"
                    className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500">Tanggal Dokumen</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                    className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Card 2: Pengirim & Penerima (Dari / Kepada) */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-xl">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-800 dark:text-white">Pengirim & Penerima</h2>
                </div>

                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={formData.show_from_to !== false}
                    onChange={(e) => setFormData(prev => ({ ...prev, show_from_to: e.target.checked }))}
                    className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                  />
                  <span>Tampilkan Section Dari-Kepada</span>
                </label>
              </div>

              {formData.show_from_to !== false && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-500">Dari (Pengirim)</label>
                    <input
                      type="text"
                      value={formData.from}
                      onChange={(e) => setFormData(prev => ({ ...prev, from: e.target.value }))}
                      placeholder="Kepala MTA"
                      className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-500">Kepada (Penerima)</label>
                    <input
                      type="text"
                      value={formData.to}
                      onChange={(e) => setFormData(prev => ({ ...prev, to: e.target.value }))}
                      placeholder="Pengurus Yayasan At-Tauhid"
                      className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Card 3: Kop Surat Lembaga + Logo */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-700">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-xl">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-sm font-bold text-slate-800 dark:text-white">Kop Surat Lembaga</h2>
                  <p className="text-[11px] text-slate-400">
                    Kop dan logo mengikuti lembaga pembuat memo; memo hanya tampil untuk lembaga tersebut.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsKopOpen(v => !v)}
                  className="text-[11px] font-bold text-emerald-600 hover:underline whitespace-nowrap"
                >
                  {isKopOpen ? 'Sembunyikan teks kop' : 'Sunting teks kop'}
                </button>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">Lembaga Pembuat (pemilik kop)</label>
                <select
                  value={formData.institution || institutionChoices[0] || ''}
                  onChange={e => handleInstitutionChange(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-semibold"
                >
                  {institutionChoices.map(code => (
                    <option key={code} value={code}>
                      {MEMO_INSTITUTION_OPTIONS.find(o => o.code === code)?.label ?? code}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Lembaga pada profil akun: {myInstitutions.length ? myInstitutions.join(' · ') : 'belum terisi'}
                  {isPanitiaAdmin ? ' · Admin/TU boleh memilih lembaga mana saja' : ''}
                </p>
              </div>

              {isKopOpen && (
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3">
                  {([
                    { field: 'line1', label: 'Baris 1 — contoh: PONDOK PESANTREN' },
                    { field: 'line2', label: 'Baris 2 — nama besar lembaga induk' },
                    { field: 'line3', label: 'Baris 3 — nama lembaga pembuat memo' },
                    { field: 'address', label: 'Alamat' },
                    { field: 'contact', label: 'Telepon / E-mail' },
                  ] as const).map(({ field, label }) => (
                    <div key={field}>
                      <label className="text-[11px] font-semibold text-slate-500">{label}</label>
                      <input
                        type="text"
                        value={kop[field]}
                        onChange={e => handleKopFieldChange(field, e.target.value)}
                        className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 text-[11px]"
                      />
                    </div>
                  ))}
                  <p className="text-[10.5px] text-slate-400">
                    Suntingan hanya berlaku untuk memo ini (ikut tersimpan bersama memo). Memo lain tetap memakai
                    kop default lembaga masing-masing.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                {/* Logo Kiri */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-slate-500">Logo Kiri (Yayasan)</span>
                  <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 border flex items-center justify-center overflow-hidden flex-shrink-0">
                      {formData.logo_left_url ? (
                        <img src={formData.logo_left_url} className="w-full h-full object-contain" alt="Logo Kiri" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {formData.logo_left_url ? (
                        <button
                          onClick={() => setFormData(p => ({ ...p, logo_left_url: '' }))}
                          className="text-[11px] font-bold text-red-500 hover:underline"
                        >
                          Hapus Logo
                        </button>
                      ) : (
                        <label className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer">
                          Upload Logo
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'logo_left')}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                {/* Logo Kanan */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-slate-500">Logo Kanan (Sekolah)</span>
                  <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 border flex items-center justify-center overflow-hidden flex-shrink-0">
                      {formData.logo_right_url ? (
                        <img src={formData.logo_right_url} className="w-full h-full object-contain" alt="Logo Kanan" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {formData.logo_right_url ? (
                        <button
                          onClick={() => setFormData(p => ({ ...p, logo_right_url: '' }))}
                          className="text-[11px] font-bold text-red-500 hover:underline"
                        >
                          Hapus Logo
                        </button>
                      ) : (
                        <label className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer">
                          Upload Logo
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'logo_right')}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 4: Narasi Pembuka & Penutup */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-700">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-xl">
                  <PenTool className="w-4 h-4" />
                </div>
                <h2 className="text-sm font-bold text-slate-800 dark:text-white">Narasi Surat</h2>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">Muqodimah / Pembuka Surat</label>
                <textarea
                  rows={3}
                  value={formData.opening}
                  onChange={(e) => setFormData(prev => ({ ...prev, opening: e.target.value }))}
                  placeholder="Semoga Allah selalu memberikan perlindungan kepada kita semua..."
                  className="w-full mt-1 p-3 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs leading-relaxed"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500">Keterangan / Penutup Surat</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Semoga Allah Subhanahu wa ta’ala memberikan nikmat hidayah..."
                  className="w-full mt-1 p-3 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs leading-relaxed"
                />
              </div>
            </div>

            {/* Card 5: Susunan Tabel Dinamis */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-xl">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-800 dark:text-white">Tabel Data Dinamis</h2>
                </div>

                <button
                  onClick={handleAddTable}
                  className="px-3 py-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-400 rounded-lg text-xs font-bold flex items-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Tabel
                </button>
              </div>

              {formData.tables.length === 0 ? (
                <div className="text-center py-6 border border-dashed rounded-xl bg-slate-50/50 dark:bg-slate-900/50">
                  <p className="text-xs text-slate-400">Belum ada tabel data. Klik "Tambah Tabel" jika surat memerlukan lampiran tabel.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {formData.tables.map((table) => (
                    <div key={table.id} className="bg-slate-50/80 dark:bg-slate-900/80 rounded-xl p-4 border border-slate-200 dark:border-slate-700 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <input
                          value={table.title}
                          onChange={(e) => handleTableChange(table.id, 'title', e.target.value)}
                          placeholder="Judul Tabel (Opsional)"
                          className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold flex-1 outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                        <button
                          onClick={() => handleRemoveTable(table.id)}
                          className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg transition"
                          title="Hapus Tabel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Header columns config */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {table.headers.map((h, hIdx) => (
                          <div key={hIdx} className="flex-shrink-0 relative group">
                            <input
                              value={h}
                              onChange={(e) => handleHeaderChange(table.id, hIdx, e.target.value)}
                              className="bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold uppercase px-3 py-1 rounded-lg border border-emerald-200 outline-none w-28 text-center"
                            />
                            {table.headers.length > 1 && (
                              <button
                                onClick={() => handleRemoveColumn(table.id, hIdx)}
                                className="absolute -top-1 -right-1 bg-white text-red-500 rounded-full shadow p-0.5 scale-0 group-hover:scale-100 transition"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          onClick={() => handleAddColumn(table.id)}
                          className="text-emerald-600 hover:bg-emerald-50 px-2 py-1 rounded-lg text-xs font-bold flex-shrink-0"
                        >
                          + Kolom
                        </button>
                      </div>

                      {/* Rows data */}
                      <div className="space-y-2">
                        {table.rows.map((row, rIdx) => (
                          <div key={rIdx} className="flex items-center gap-2">
                            <span className="w-5 text-center text-xs font-bold text-slate-400">{rIdx + 1}</span>
                            <div className="flex-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
                              {row.map((cell, cIdx) => (
                                <input
                                  key={cIdx}
                                  value={cell}
                                  onChange={(e) => handleRowDataChange(table.id, rIdx, cIdx, e.target.value)}
                                  placeholder="..."
                                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 rounded-lg text-xs outline-none focus:ring-1 focus:ring-emerald-500"
                                />
                              ))}
                            </div>
                            <button
                              onClick={() => handleRemoveRow(table.id, rIdx)}
                              className="text-slate-300 hover:text-red-500 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      <button
                        onClick={() => handleAddRow(table.id)}
                        className="w-full py-1.5 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50/20 text-xs font-bold flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Baris Data
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Card 6: Penandatangan & Pengesahan */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-700 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-xl">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-800 dark:text-white">Penandatangan & Pengesahan</h2>
                </div>
              </div>

              {/* Pejabat Penandatangan / Kepala Sekolah */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Nama Pejabat / Kepala Sekolah *</label>
                  <input
                    type="text"
                    value={formData.signatory_name}
                    onChange={(e) => setFormData(prev => ({ ...prev, signatory_name: e.target.value }))}
                    placeholder="Contoh: Azali, M.Pd"
                    className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-500">Jabatan Pejabat *</label>
                  <input
                    type="text"
                    value={formData.signatory_role}
                    onChange={(e) => setFormData(prev => ({ ...prev, signatory_role: e.target.value }))}
                    placeholder="Contoh: Kepala MTA At-Tauhid"
                    className="w-full mt-1 px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-bold"
                  />
                </div>

                {/* Compact Uploader TTD & Stempel */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-slate-500">Tanda Tangan Pejabat</span>
                  <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <div className="w-12 h-10 rounded-lg bg-white dark:bg-slate-800 border flex items-center justify-center overflow-hidden flex-shrink-0">
                      {formData.signature_url ? (
                        <img src={formData.signature_url} className="w-full h-full object-contain" alt="TTD" />
                      ) : (
                        <PenTool className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {formData.signature_url ? (
                        <button
                          onClick={() => setFormData(p => ({ ...p, signature_url: '' }))}
                          className="text-[11px] font-bold text-red-500 hover:underline"
                        >
                          Hapus TTD
                        </button>
                      ) : (
                        <label className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer">
                          Upload TTD
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'signature')}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-slate-500">Stempel Sekolah</span>
                  <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                    <div className="w-12 h-10 rounded-lg bg-white dark:bg-slate-800 border flex items-center justify-center overflow-hidden flex-shrink-0">
                      {formData.stamp_url ? (
                        <img src={formData.stamp_url} className="w-full h-full object-contain" alt="Stempel" />
                      ) : (
                        <Building2 className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {formData.stamp_url ? (
                        <button
                          onClick={() => setFormData(p => ({ ...p, stamp_url: '' }))}
                          className="text-[11px] font-bold text-red-500 hover:underline"
                        >
                          Hapus Stempel
                        </button>
                      ) : (
                        <label className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer">
                          Upload Stempel
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'stamp')}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Optional Mudir Toggle Card */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-4">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.show_mudir === true}
                      onChange={(e) => setFormData(prev => ({ ...prev, show_mudir: e.target.checked }))}
                      className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-white">Tampilkan Pengesahan Mudir (Tanda Tangan Kiri Tambahan)</span>
                      <p className="text-[10px] text-slate-400">Aktifkan hanya jika memo memerlukan tanda tangan pengesahan dari Mudir</p>
                    </div>
                  </label>

                  {formData.show_mudir && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="md:col-span-2">
                        <label className="text-xs font-semibold text-slate-500">Nama Mudir</label>
                        <input
                          type="text"
                          value={formData.mudir_name || ''}
                          onChange={(e) => setFormData(prev => ({ ...prev, mudir_name: e.target.value }))}
                          placeholder="Nama Mudir"
                          className="w-full mt-1 px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 text-xs font-bold"
                        />
                      </div>

                      <div className="space-y-2">
                        <span className="text-xs font-semibold text-slate-500">TTD Mudir</span>
                        <div className="flex items-center gap-3 bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                          <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-slate-900 border flex items-center justify-center overflow-hidden flex-shrink-0">
                            {formData.mudir_signature_url ? (
                              <img src={formData.mudir_signature_url} className="w-full h-full object-contain" alt="TTD Mudir" />
                            ) : (
                              <PenTool className="w-4 h-4 text-slate-300" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            {formData.mudir_signature_url ? (
                              <button
                                onClick={() => setFormData(p => ({ ...p, mudir_signature_url: '' }))}
                                className="text-[11px] font-bold text-red-500 hover:underline"
                              >
                                Hapus TTD
                              </button>
                            ) : (
                              <label className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer">
                                Upload TTD
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'mudir_signature')}
                                  className="hidden"
                                />
                              </label>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <span className="text-xs font-semibold text-slate-500">Stempel Mudir</span>
                        <div className="flex items-center gap-3 bg-white dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                          <div className="w-10 h-10 rounded-lg bg-slate-50 dark:bg-slate-900 border flex items-center justify-center overflow-hidden flex-shrink-0">
                            {formData.mudir_stamp_url ? (
                              <img src={formData.mudir_stamp_url} className="w-full h-full object-contain" alt="Stempel Mudir" />
                            ) : (
                              <Building2 className="w-4 h-4 text-slate-300" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            {formData.mudir_stamp_url ? (
                              <button
                                onClick={() => setFormData(p => ({ ...p, mudir_stamp_url: '' }))}
                                className="text-[11px] font-bold text-red-500 hover:underline"
                              >
                                Hapus Stempel
                              </button>
                            ) : (
                              <label className="text-[11px] font-bold text-emerald-600 hover:underline cursor-pointer">
                                Upload Stempel
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0], 'mudir_stamp')}
                                  className="hidden"
                                />
                              </label>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Split View Sheet Side */}
          {viewMode === 'split' && (
            <div className="lg:col-span-5 hidden lg:block">
              <div className="sticky top-28">
                <PaperSheetPreview />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MemoFormPage;
