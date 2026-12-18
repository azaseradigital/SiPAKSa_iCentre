import React, { useState, useEffect } from 'react';
import {
  Printer,
  Plus,
  Trash2,
  Save,
  History,
  Search,
  FileText,
  CheckCircle2,
  Share2,
  Copy,
  RotateCcw,
  CreditCard,
  Building,
  Phone,
  User,
  Calendar,
  DollarSign,
  Check,
  Sparkles,
  ArrowLeft,
  Download,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  ChevronDown,
  ChevronUp,
  Settings2,
  PenTool,
  Pencil,
  CopyPlus,
  Image as ImageIcon,
  Upload,
  Cloud,
  Link as LinkIcon
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/AuthContext';

export type TransactionType = 'penerimaan' | 'pengeluaran' | 'tagihan';

export interface NotaItem {
  id: string;
  description: string;
  qty: number;
  price: number;
}

export interface NotaData {
  id: string;
  transactionType: TransactionType;
  notaNumber: string;
  date: string;
  dueDate?: string; // Khusus Invoice Tagihan
  payerName: string; // Nama Pembayar / Penerima / Vendor Penagih
  studentId?: string;
  className?: string;
  phone?: string;
  category: string;
  paymentMethod: string;
  status: 'Lunas' | 'DP / Cicilan' | 'Belum Lunas' | 'Menunggu Pembayaran';
  items: NotaItem[];
  discount: number;
  notes: string;
  officerName: string; // Petugas / Bendahara Yayasan
  recipientBankInfo?: string; // Info Rekening Vendor jika Tagihan/Pengeluaran
  
  // Custom Kop Surat
  instName?: string;
  instSub?: string;
  instAddress?: string;
  instContact?: string;
  logoUrl?: string;
  secondaryLogoUrl?: string;

  // Custom Signature Section
  signatureCity?: string;
  signatureLeftTitle?: string;
  signatureRightTitle?: string;

  createdAt: string;
}

// Function to convert numbers to Indonesian words (Terbilang)
function terbilang(angka: number): string {
  const bil = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
  let temp = '';
  if (angka < 12) {
    temp = ' ' + bil[Math.floor(angka)];
  } else if (angka < 20) {
    temp = terbilang(angka - 10) + ' Belas';
  } else if (angka < 100) {
    temp = terbilang(Math.floor(angka / 10)) + ' Puluh' + terbilang(angka % 10);
  } else if (angka < 200) {
    temp = ' Seratus' + terbilang(angka - 100);
  } else if (angka < 1000) {
    temp = terbilang(Math.floor(angka / 100)) + ' Ratus' + terbilang(angka % 100);
  } else if (angka < 2000) {
    temp = ' Seribu' + terbilang(angka - 1000);
  } else if (angka < 1000000) {
    temp = terbilang(Math.floor(angka / 1000)) + ' Ribu' + terbilang(angka % 1000);
  } else if (angka < 1000000000) {
    temp = terbilang(Math.floor(angka / 1000000)) + ' Juta' + terbilang(Math.floor(angka % 1000000));
  } else if (angka < 1000000000000) {
    temp = terbilang(Math.floor(angka / 1000000000)) + ' Milyar' + terbilang(Math.floor(angka % 1000000000));
  }
  return temp.trim();
}

export function formatTerbilangRupiah(amount: number): string {
  if (isNaN(amount) || amount === 0) return 'Nol Rupiah';
  return terbilang(Math.abs(amount)) + ' Rupiah';
}

export function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    const [year, month, day] = parts;
    return `${day}-${month}-${year}`;
  }
  return dateStr;
}

function compressImage(dataUrl: string, maxWidth = 360, maxHeight = 160): Promise<string> {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      const ratio = Math.min(maxWidth / width, maxHeight / height);
      if (ratio < 1) {
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png'));
      } else {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

const MAIN_STORAGE_KEY = 'icentre_nota_history';

const DEFAULT_INST_NAME = 'YAYASAN AT TAUHID AL ISLAMY BANGKA BELITUNG';
const DEFAULT_INST_SUB = 'Pondok Pesantren & Sekolah Islam Terpadu At-Tauhid';
const DEFAULT_INST_ADDRESS = 'Bangka Belitung, Indonesia';
const DEFAULT_INST_CONTACT = 'Website: attauhid.or.id | WhatsApp: 0812-3456-7890';

const DEFAULT_CLOUD_NAME = 'bqd9a4h4';
const DEFAULT_UPLOAD_PRESET = 'video upload';

export const NotaPembayaranPage: React.FC = () => {
  const { toast } = useToast();
  const { displayName } = useAuth();

  const generateNotaNumber = (type: TransactionType) => {
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const prefix = type === 'penerimaan' ? 'KM' : type === 'pengeluaran' ? 'KK' : 'INV';
    return `${prefix}-${dateStr}-${randomDigits}`;
  };

  const [activeTab, setActiveTab] = useState<'create' | 'history'>('create');
  
  // Transaction Mode State
  const [transactionType, setTransactionType] = useState<TransactionType>('penerimaan');

  // Custom Kop Surat Accordion State
  const [showCustomKop, setShowCustomKop] = useState<boolean>(false);
  const [instName, setInstName] = useState<string>(DEFAULT_INST_NAME);
  const [instSub, setInstSub] = useState<string>(DEFAULT_INST_SUB);
  const [instAddress, setInstAddress] = useState<string>(DEFAULT_INST_ADDRESS);
  const [instContact, setInstContact] = useState<string>(DEFAULT_INST_CONTACT);
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [secondaryLogoUrl, setSecondaryLogoUrl] = useState<string>('');

  // Cloudinary Settings State (Defaulting to Cloudinary account: bqd9a4h4)
  const [cloudName, setCloudName] = useState<string>(() => localStorage.getItem('icentre_cloudinary_name') || DEFAULT_CLOUD_NAME);
  const [uploadPreset, setUploadPreset] = useState<string>(() => localStorage.getItem('icentre_cloudinary_preset') || DEFAULT_UPLOAD_PRESET);
  const [isUploadingCloudinary, setIsUploadingCloudinary] = useState<boolean>(false);

  const handleSaveCloudinaryConfig = (cName: string, preset: string) => {
    setCloudName(cName);
    setUploadPreset(preset);
    localStorage.setItem('icentre_cloudinary_name', cName);
    localStorage.setItem('icentre_cloudinary_preset', preset);
    toast({
      title: 'Pengaturan Cloudinary Disimpan',
      description: `Cloud Name: ${cName || '(Kosong)'}, Preset: ${preset || '(Kosong)'}`,
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>, isSecondary = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: 'Ukuran File Terlalu Besar',
        description: 'Maksimal ukuran file logo adalah 10MB.',
        variant: 'destructive'
      });
      return;
    }

    const effectiveCloudName = (cloudName || DEFAULT_CLOUD_NAME).trim();
    const effectiveUploadPreset = (uploadPreset || DEFAULT_UPLOAD_PRESET).trim();

    setIsUploadingCloudinary(true);
    toast({
      title: 'Mengunggah ke Cloudinary...',
      description: `Mengunggah logo ke Cloudinary (${effectiveCloudName})...`,
    });

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', effectiveUploadPreset);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${effectiveCloudName}/image/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || 'Gagal mengunggah gambar ke Cloudinary');
      }

      const data = await res.json();
      const secureUrl = data.secure_url;

      if (isSecondary) {
        setSecondaryLogoUrl(secureUrl);
      } else {
        setLogoUrl(secureUrl);
      }

      toast({
        title: 'Logo Cloudinary Berhasil!',
        description: `Gambar tersimpan di Cloudinary (${secureUrl.slice(0, 35)}...)`,
      });
    } catch (err: any) {
      console.error('Cloudinary upload error:', err);
      toast({
        title: 'Upload Cloudinary Gagal',
        description: `${err.message || 'Gagal'}. Menggunakan mode penyimpanan lokal terkompresi.`,
        variant: 'destructive'
      });

      // Fallback to compressed Data URL
      const reader = new FileReader();
      reader.onloadend = async () => {
        const compressed = await compressImage(reader.result as string, 180, 180);
        if (isSecondary) setSecondaryLogoUrl(compressed);
        else setLogoUrl(compressed);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsUploadingCloudinary(false);
    }
  };

  // Custom Signature Accordion State
  const [showCustomSig, setShowCustomSig] = useState<boolean>(false);
  const [signatureCity, setSignatureCity] = useState<string>('Bangka Belitung');
  const [signatureLeftTitle, setSignatureLeftTitle] = useState<string>('');
  const [signatureRightTitle, setSignatureRightTitle] = useState<string>('');

  // Form State
  const [notaNumber, setNotaNumber] = useState<string>(generateNotaNumber('penerimaan'));
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState<string>(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [payerName, setPayerName] = useState<string>('');
  const [studentId, setStudentId] = useState<string>('');
  const [className, setClassName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [category, setCategory] = useState<string>('SPP Bulanan');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('Transfer Bank');
  const [status, setStatus] = useState<NotaData['status']>('Lunas');
  const [discount, setDiscount] = useState<number>(0);
  const [notes, setNotes] = useState<string>('Jazakumullah Khairan.');
  const [officerName, setOfficerName] = useState<string>(displayName || 'Ikhwan Fadhilah');
  const [recipientBankInfo, setRecipientBankInfo] = useState<string>('');

  const [items, setItems] = useState<NotaItem[]>([
    { id: '1', description: 'SPP Bulan Ini', qty: 1, price: 500000 }
  ]);

  // History State
  const [history, setHistory] = useState<NotaData[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [previewNota, setPreviewNota] = useState<NotaData | null>(null);

  // Switch transaction type
  const handleTypeChange = (type: TransactionType) => {
    setTransactionType(type);
    setNotaNumber(generateNotaNumber(type));
    if (type === 'penerimaan') {
      setCategory('SPP Bulanan');
      setStatus('Lunas');
      setNotes('Jazakumullah Khairan atas pembayarannya.');
      setItems([{ id: '1', description: 'SPP Bulan Ini', qty: 1, price: 500000 }]);
    } else if (type === 'pengeluaran') {
      setCategory('Pembelian Alat & Operasional');
      setStatus('Lunas');
      setNotes('Pembayaran oleh Yayasan At-Tauhid telah selesai.');
      setItems([{ id: '1', description: 'Pembelian Konsumsi & Operasional', qty: 1, price: 250000 }]);
    } else {
      setCategory('Tagihan Vendor / Supplier');
      setStatus('Menunggu Pembayaran');
      setNotes('Mohon dilakukan pembayaran sebelum tanggal jatuh tempo.');
      setItems([{ id: '1', description: 'Pengadaan Buku Diniyah / Pemeliharaan', qty: 1, price: 1500000 }]);
    }
  };

  // Load history from ALL possible localStorage keys (consolidated migration)
  useEffect(() => {
    const keysToCheck = [
      'icentre_nota_history',
      'icentre_nota_history_v4',
      'icentre_nota_history_v3',
      'icentre_nota_history_v2',
      'icentre_nota_history_v1'
    ];

    let consolidatedItems: NotaData[] = [];
    const seenIds = new Set<string>();

    keysToCheck.forEach(key => {
      const raw = localStorage.getItem(key);
      if (raw) {
        try {
          const parsed: NotaData[] = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            parsed.forEach(item => {
              const itemKey = item.id || item.notaNumber;
              if (itemKey && !seenIds.has(itemKey)) {
                seenIds.add(itemKey);
                consolidatedItems.push(item);
              }
            });
          }
        } catch (err) {
          console.error(`Failed parsing key ${key}`, err);
        }
      }
    });

    setHistory(consolidatedItems);
    try {
      if (consolidatedItems.length > 0) {
        localStorage.setItem(MAIN_STORAGE_KEY, JSON.stringify(consolidatedItems));
      }
      ['icentre_nota_history_v4', 'icentre_nota_history_v3', 'icentre_nota_history_v2', 'icentre_nota_history_v1'].forEach(k => {
        localStorage.removeItem(k);
      });
    } catch (err) {
      console.warn('Quota warning on load cleanup:', err);
    }
  }, []);

  // Save history to localStorage with quota protection & fallback
  const saveHistoryToStorage = (updatedHistory: NotaData[]) => {
    setHistory(updatedHistory);

    // Remove legacy version keys first to free up browser quota
    ['icentre_nota_history_v4', 'icentre_nota_history_v3', 'icentre_nota_history_v2', 'icentre_nota_history_v1'].forEach(k => {
      localStorage.removeItem(k);
    });

    try {
      localStorage.setItem(MAIN_STORAGE_KEY, JSON.stringify(updatedHistory));
    } catch (err) {
      console.warn('QuotaExceededError caught, attempting quota optimization...', err);

      // Attempt 1: Trim list to latest 50 items
      try {
        const trimmed = updatedHistory.slice(0, 50);
        localStorage.setItem(MAIN_STORAGE_KEY, JSON.stringify(trimmed));
      } catch (err2) {
        // Attempt 2: Strip heavy logo data URLs from older history entries (keep logos for latest 3)
        const lightweight = updatedHistory.slice(0, 30).map((item, idx) => {
          if (idx >= 3) {
            return { ...item, logoUrl: undefined, secondaryLogoUrl: undefined };
          }
          return item;
        });
        try {
          localStorage.setItem(MAIN_STORAGE_KEY, JSON.stringify(lightweight));
        } catch (err3) {
          console.error('Failed saving history after full optimization:', err3);
          toast({
            title: 'Penyimpanan Penuh',
            description: 'Penyimpanan browser penuh. Nota tetap dapat digunakan & dicetak.',
            variant: 'destructive'
          });
        }
      }
    }
  };

  const handleAddItem = () => {
    setItems(prev => [
      ...prev,
      { id: Date.now().toString(), description: '', qty: 1, price: 0 }
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) {
      toast({
        title: 'Perhatian',
        description: 'Minimal harus ada 1 rincian item pembayaran.',
        variant: 'destructive'
      });
      return;
    }
    setItems(prev => prev.filter(item => item.id !== id));
  };

  const handleItemChange = (id: string, field: keyof NotaItem, value: any) => {
    setItems(prev =>
      prev.map(item => {
        if (item.id === id) {
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  const calculateSubtotal = () => {
    return items.reduce((acc, item) => acc + (item.qty * item.price), 0);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    return Math.max(0, subtotal - discount);
  };

  const resetForm = () => {
    setTransactionType('penerimaan');
    setNotaNumber(generateNotaNumber('penerimaan'));
    setDate(new Date().toISOString().slice(0, 10));
    setDueDate(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setPayerName('');
    setStudentId('');
    setClassName('');
    setPhone('');
    setCategory('SPP Bulanan');
    setPaymentMethod('Transfer Bank');
    setStatus('Lunas');
    setDiscount(0);
    setNotes('Jazakumullah Khairan atas pembayarannya.');
    setRecipientBankInfo('');
    setInstName(DEFAULT_INST_NAME);
    setInstSub(DEFAULT_INST_SUB);
    setInstAddress(DEFAULT_INST_ADDRESS);
    setInstContact(DEFAULT_INST_CONTACT);
    setLogoUrl('');
    setSecondaryLogoUrl('');
    setSignatureCity('Bangka Belitung');
    setSignatureLeftTitle('');
    setSignatureRightTitle('');
    setOfficerName(displayName || 'Ikhwan Fadhilah');
    setItems([{ id: '1', description: 'SPP Bulan Ini', qty: 1, price: 500000 }]);
    setPreviewNota(null);
  };

  const isCustomCategory = category.toLowerCase().includes('lain') || category.toLowerCase().includes('custom');

  const currentNotaData: NotaData = {
    id: notaNumber,
    transactionType,
    notaNumber,
    date,
    dueDate,
    payerName: payerName || (transactionType === 'penerimaan' ? 'Orang Tua / Santri' : 'Pihak Luar / Vendor'),
    studentId,
    className,
    phone,
    category: (isCustomCategory && customCategory.trim()) ? customCategory.trim() : category,
    paymentMethod,
    status,
    items,
    discount,
    notes,
    officerName: officerName || 'Bendahara',
    recipientBankInfo,
    instName,
    instSub,
    instAddress,
    instContact,
    logoUrl,
    secondaryLogoUrl,
    signatureCity,
    signatureLeftTitle,
    signatureRightTitle,
    createdAt: new Date().toISOString()
  };

  const activeNota = previewNota || currentNotaData;

  const standardCategories = [
    'SPP Bulanan', 'Uang Pangkal / Daftar Ulang', 'Pemesanan Buku & Seragam', 'Infaq / Donasi Basri', 'Uang Kegiatan & Ujian',
    'Pembelian Alat & Pengadaan', 'Honorarium / Jasa Profesional', 'Konsumsi & Operasional KBM', 'Pemeliharaan & Gedung', 'Kegiatan & Event Santri',
    'Tagihan Supplier Buku / Seragam', 'Tagihan Listrik / Air / Internet', 'Tagihan Pekerjaan Jasa & Kontraktor', 'Tagihan Vendor Operasional'
  ];

  const handleEditNota = (nota: NotaData) => {
    setTransactionType(nota.transactionType || 'penerimaan');
    setNotaNumber(nota.notaNumber);
    setDate(nota.date);
    setDueDate(nota.dueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setPayerName(nota.payerName || '');
    setStudentId(nota.studentId || '');
    setClassName(nota.className || '');
    setPhone(nota.phone || '');

    if (standardCategories.includes(nota.category)) {
      setCategory(nota.category);
      setCustomCategory('');
    } else {
      setCategory(
        nota.transactionType === 'penerimaan'
          ? 'Lain-lain'
          : nota.transactionType === 'pengeluaran'
          ? 'Pengeluaran Lainnya'
          : 'Tagihan Lain-lain'
      );
      setCustomCategory(nota.category || '');
    }

    setPaymentMethod(nota.paymentMethod || 'Transfer Bank');
    setStatus(nota.status || 'Lunas');
    setDiscount(nota.discount || 0);
    setNotes(nota.notes || '');
    setOfficerName(nota.officerName || displayName || 'Ikhwan Fadhilah');
    setRecipientBankInfo(nota.recipientBankInfo || '');

    if (nota.instName) setInstName(nota.instName);
    if (nota.instSub) setInstSub(nota.instSub);
    if (nota.instAddress) setInstAddress(nota.instAddress);
    if (nota.instContact) setInstContact(nota.instContact);
    setLogoUrl(nota.logoUrl || '');
    setSecondaryLogoUrl(nota.secondaryLogoUrl || '');

    if (nota.signatureCity) setSignatureCity(nota.signatureCity);
    if (nota.signatureLeftTitle !== undefined) setSignatureLeftTitle(nota.signatureLeftTitle);
    if (nota.signatureRightTitle !== undefined) setSignatureRightTitle(nota.signatureRightTitle);

    setItems(nota.items && nota.items.length > 0 ? nota.items : [{ id: '1', description: 'Pembayaran', qty: 1, price: 0 }]);
    setPreviewNota(null);
    setActiveTab('create');

    toast({
      title: 'Mode Edit Aktif',
      description: `Dokumen #${nota.notaNumber} dimuat ke formulir. Silakan ubah & klik Simpan.`,
    });
  };

  const handleDuplicateNota = (nota: NotaData) => {
    const type = nota.transactionType || 'penerimaan';
    const newNotaNumber = generateNotaNumber(type);

    setTransactionType(type);
    setNotaNumber(newNotaNumber);
    setDate(new Date().toISOString().slice(0, 10));
    setDueDate(nota.dueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setPayerName(nota.payerName || '');
    setStudentId(nota.studentId || '');
    setClassName(nota.className || '');
    setPhone(nota.phone || '');

    if (standardCategories.includes(nota.category)) {
      setCategory(nota.category);
      setCustomCategory('');
    } else {
      setCategory(
        type === 'penerimaan'
          ? 'Lain-lain'
          : type === 'pengeluaran'
          ? 'Pengeluaran Lainnya'
          : 'Tagihan Lain-lain'
      );
      setCustomCategory(nota.category || '');
    }

    setPaymentMethod(nota.paymentMethod || 'Transfer Bank');
    setStatus(nota.status || 'Lunas');
    setDiscount(nota.discount || 0);
    setNotes(nota.notes || '');
    setOfficerName(nota.officerName || displayName || 'Ikhwan Fadhilah');
    setRecipientBankInfo(nota.recipientBankInfo || '');

    if (nota.instName) setInstName(nota.instName);
    if (nota.instSub) setInstSub(nota.instSub);
    if (nota.instAddress) setInstAddress(nota.instAddress);
    if (nota.instContact) setInstContact(nota.instContact);
    setLogoUrl(nota.logoUrl || '');
    setSecondaryLogoUrl(nota.secondaryLogoUrl || '');

    if (nota.signatureCity) setSignatureCity(nota.signatureCity);
    if (nota.signatureLeftTitle !== undefined) setSignatureLeftTitle(nota.signatureLeftTitle);
    if (nota.signatureRightTitle !== undefined) setSignatureRightTitle(nota.signatureRightTitle);

    setItems(
      nota.items && nota.items.length > 0
        ? nota.items.map((i, idx) => ({ ...i, id: `${Date.now()}_${idx}` }))
        : [{ id: '1', description: 'Pembayaran', qty: 1, price: 0 }]
    );
    setPreviewNota(null);
    setActiveTab('create');

    toast({
      title: 'Dokumen Berhasil Diduplikat!',
      description: `Salinan baru dibuat dengan No. #${newNotaNumber}. Silakan sesuaikan lalu klik Simpan.`,
    });
  };

  const handleSaveNota = () => {
    if (!payerName.trim()) {
      toast({
        title: 'Form Belum Lengkap',
        description: `Mohon masukkan ${transactionType === 'penerimaan' ? 'Nama Santri / Pembayar' : transactionType === 'pengeluaran' ? 'Nama Penerima / Vendor' : 'Nama Penagih / Vendor'}.`,
        variant: 'destructive'
      });
      return;
    }

    const existingIndex = history.findIndex(n => n.notaNumber === notaNumber);
    let updated: NotaData[];
    if (existingIndex >= 0) {
      updated = [...history];
      updated[existingIndex] = currentNotaData;
    } else {
      updated = [currentNotaData, ...history];
    }

    saveHistoryToStorage(updated);
    toast({
      title: 'Berhasil Disimpan',
      description: `Nota #${notaNumber} telah tersimpan di riwayat.`,
    });
  };

  const handlePrint = () => {
    if (!payerName.trim() && !previewNota) {
      toast({
        title: 'Perhatian',
        description: 'Mohon lengkapi Nama Pembayar / Penerima sebelum mencetak nota.',
        variant: 'destructive'
      });
      return;
    }
    window.print();
  };

  const handleDownloadPDF = async () => {
    if (!payerName.trim() && !previewNota) {
      toast({
        title: 'Perhatian',
        description: 'Mohon lengkapi data nama sebelum mengunduh PDF.',
        variant: 'destructive'
      });
      return;
    }

    const element = document.getElementById('printable-nota');
    if (!element) {
      toast({
        title: 'Error',
        description: 'Elemen nota tidak ditemukan.',
        variant: 'destructive'
      });
      return;
    }

    toast({
      title: 'Memproses PDF...',
      description: 'Mohon tunggu sebentar, file PDF sedang dibuat.',
    });

    try {
      // @ts-ignore
      const html2pdfModule = await import('html2pdf.js');
      const html2pdf = html2pdfModule.default || html2pdfModule;

      const titleType = activeNota.transactionType === 'penerimaan' ? 'Kwitansi_Masuk' : activeNota.transactionType === 'pengeluaran' ? 'Kwitansi_Keluar' : 'Invoice_Tagihan';

      const opt = {
        margin: 6,
        filename: `${titleType}_${activeNota.notaNumber}_${(activeNota.payerName || 'At-Tauhid').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      await (html2pdf as any)().set(opt).from(element).save();

      toast({
        title: 'PDF Berhasil Diunduh!',
        description: `File ${opt.filename} telah disimpan ke perangkat Anda.`,
      });
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast({
        title: 'Gagal Membuat PDF',
        description: 'Mencoba membuka dialog cetak browser sebagai alternatif.',
        variant: 'destructive'
      });
      window.print();
    }
  };

  const handleCopyWA = () => {
    const total = activeNota.items.reduce((acc, item) => acc + (item.qty * item.price), 0) - activeNota.discount;
    const formattedTotal = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(total);
    
    const itemDetails = activeNota.items.map((it, idx) => `${idx + 1}. ${it.description} (${it.qty}x) - Rp ${it.price.toLocaleString('id-ID')}`).join('\n');

    const typeTitle = activeNota.transactionType === 'penerimaan' 
      ? 'KWITANSI PENERIMAAN' 
      : activeNota.transactionType === 'pengeluaran' 
      ? 'BUKTI PENGELUARAN KAS' 
      : 'INVOICE / NOTA TAGIHAN';

    const message = `*${typeTitle} - ${activeNota.instName || DEFAULT_INST_NAME}*\n----------------------------------------\n*No. Dokumen:* ${activeNota.notaNumber}\n*Tanggal:* ${formatDisplayDate(activeNota.date)}\n*Pihak Terkait:* ${activeNota.payerName} ${activeNota.className ? `(${activeNota.className})` : ''}\n*Kategori:* ${activeNota.category}\n*Status:* ${activeNota.status}\n\n*Rincian:*\n${itemDetails}\n\n*Total:* ${formattedTotal}\n*Terbilang:* _${formatTerbilangRupiah(total)}_\n\n*Keterangan:* ${activeNota.notes}\n----------------------------------------\n_${activeNota.instName || DEFAULT_INST_NAME}_`;

    navigator.clipboard.writeText(message);
    toast({
      title: 'Tersalin ke Clipboard!',
      description: 'Ringkasan dokumen siap dikirim via WhatsApp.',
    });
  };

  const handleDeleteHistory = (id: string) => {
    const updated = history.filter(h => h.id !== id);
    saveHistoryToStorage(updated);
    if (previewNota?.id === id) setPreviewNota(null);
    toast({
      title: 'Dihapus',
      description: 'Riwayat nota telah dihapus.',
    });
  };

  const filteredHistory = history.filter(item => {
    const q = searchQuery.toLowerCase();
    return (
      item.notaNumber.toLowerCase().includes(q) ||
      item.payerName.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.className && item.className.toLowerCase().includes(q))
    );
  });

  const totalCalculated = activeNota.items.reduce((acc, item) => acc + (item.qty * item.price), 0) - activeNota.discount;

  return (
    <div className="pb-12 print:bg-white print:p-0 print:m-0">
      
      {/* CSS For Printing Customization */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-nota, #printable-nota * {
            visibility: visible;
          }
          #printable-nota {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 20px;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
            color: black !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Screen Header Controls (Hidden on Print) */}
      <div className="no-print max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-100 dark:bg-emerald-950/60 rounded-xl text-emerald-600 dark:text-emerald-400">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  Nota, Kwitansi & Invoice Tagihan
                  <span className="text-xs bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-medium px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                    Official Generator
                  </span>
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Penerimaan santri, pengeluaran kas ke pihak luar, dan nota tagihan vendor ke Yayasan.
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => { setActiveTab('create'); setPreviewNota(null); }}
              className={`px-4 py-2.5 rounded-xl font-medium text-sm transition flex items-center gap-2 ${
                activeTab === 'create' && !previewNota
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              <Plus className="w-4 h-4" />
              Buat Nota / Invoice
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2.5 rounded-xl font-medium text-sm transition flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              <History className="w-4 h-4" />
              Riwayat Dokumen ({history.length})
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6">
        
        {/* TAB 1: CREATE & EDIT NOTA */}
        {activeTab === 'create' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Form Inputs (Hidden on Print) */}
            <div className="no-print lg:col-span-6 space-y-6">
              
              {/* TRANSACTION TYPE SELECTOR PILLS */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 shadow-sm border border-slate-200 dark:border-slate-700">
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Pilih Jenis Transaksi / Nota:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleTypeChange('penerimaan')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition text-center ${
                      transactionType === 'penerimaan'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 ring-2 ring-emerald-500'
                        : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    Penerimaan Kas (Masuk)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTypeChange('pengeluaran')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition text-center ${
                      transactionType === 'pengeluaran'
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 ring-2 ring-blue-500'
                        : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    Pengeluaran Kas (Keluar)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTypeChange('tagihan')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition text-center ${
                      transactionType === 'tagihan'
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20 ring-2 ring-purple-500'
                        : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                  >
                    <Receipt className="w-4 h-4" />
                    Invoice Tagihan ke Yayasan
                  </button>
                </div>
              </div>

              {/* CUSTOM KOP SURAT ACCORDION CARD */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowCustomKop(!showCustomKop)}
                  className="w-full p-4 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition text-left"
                >
                  <div className="flex items-center gap-2">
                    <Settings2 className="w-4 h-4 text-emerald-600" />
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider block">
                        Pengaturan Kop Surat (Custom Header)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Ubah Nama Yayasan, Alamat & Kontak untuk Dokumen
                      </span>
                    </div>
                  </div>
                  {showCustomKop ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {showCustomKop && (
                  <div className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-3 bg-white dark:bg-slate-800">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        Nama Utama Lembaga / Yayasan
                      </label>
                      <input
                        type="text"
                        value={instName}
                        onChange={e => setInstName(e.target.value)}
                        placeholder="Contoh: YAYASAN AT TAUHID AL ISLAMY BANGKA BELITUNG"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        Sub-Judul / Unit / Pesantren
                      </label>
                      <input
                        type="text"
                        value={instSub}
                        onChange={e => setInstSub(e.target.value)}
                        placeholder="Contoh: Pondok Pesantren & Sekolah Islam Terpadu At-Tauhid"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        Alamat Lengkap
                      </label>
                      <input
                        type="text"
                        value={instAddress}
                        onChange={e => setInstAddress(e.target.value)}
                        placeholder="Contoh: Bangka Belitung, Indonesia"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        Kontak & Website
                      </label>
                      <input
                        type="text"
                        value={instContact}
                        onChange={e => setInstContact(e.target.value)}
                        placeholder="Contoh: Website: attauhid.or.id | WA: 08123456789"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white"
                      />
                    </div>
                    {/* Logo Upload & Cloudinary Section */}
                    <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Logo Utama */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                            Logo Utama (URL Cloudinary / Link HTTPS)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="https://res.cloudinary.com/..."
                              value={logoUrl}
                              onChange={e => setLogoUrl(e.target.value)}
                              className="flex-1 px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded text-slate-900 dark:text-white"
                            />
                            <label className="cursor-pointer bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 shrink-0 transition">
                              <Upload className="w-3 h-3" /> Upload
                              <input type="file" accept="image/*" className="hidden" onChange={e => handleLogoUpload(e, false)} disabled={isUploadingCloudinary} />
                            </label>
                          </div>
                          {logoUrl && (
                            <div className="mt-1 flex items-center gap-2">
                              <img src={logoUrl} alt="Preview Logo Utama" className="w-8 h-8 object-contain rounded border border-slate-200" />
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 truncate max-w-[160px]">{logoUrl}</span>
                              <button type="button" onClick={() => setLogoUrl('')} className="text-[10px] text-red-500 hover:underline">Hapus</button>
                            </div>
                          )}
                        </div>

                        {/* Logo Secondary */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                            Logo Vendor / Pihak Kedua (URL Cloudinary)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="https://res.cloudinary.com/..."
                              value={secondaryLogoUrl}
                              onChange={e => setSecondaryLogoUrl(e.target.value)}
                              className="flex-1 px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded text-slate-900 dark:text-white"
                            />
                            <label className="cursor-pointer bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 shrink-0 transition">
                              <Upload className="w-3 h-3" /> Upload
                              <input type="file" accept="image/*" className="hidden" onChange={e => handleLogoUpload(e, true)} disabled={isUploadingCloudinary} />
                            </label>
                          </div>
                          {secondaryLogoUrl && (
                            <div className="mt-1 flex items-center gap-2">
                              <img src={secondaryLogoUrl} alt="Preview Logo Vendor" className="w-8 h-8 object-contain rounded border border-slate-200" />
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 truncate max-w-[160px]">{secondaryLogoUrl}</span>
                              <button type="button" onClick={() => setSecondaryLogoUrl('')} className="text-[10px] text-red-500 hover:underline">Hapus</button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Cloudinary Integration Settings */}
                      <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                            <Cloud className="w-3.5 h-3.5 text-blue-500" />
                            Pengaturan API Cloudinary (Direct Cloud Upload)
                          </div>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            cloudName && uploadPreset
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                          }`}>
                            {cloudName && uploadPreset ? '🟢 Cloudinary Aktif' : '⚪ Mode Tempel URL / Lokal'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Cloud Name Cloudinary:</span>
                            <input
                              type="text"
                              placeholder="Contoh: demo-cloud"
                              value={cloudName}
                              onChange={e => handleSaveCloudinaryConfig(e.target.value, uploadPreset)}
                              className="w-full px-2 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block mb-0.5">Upload Preset (Unsigned):</span>
                            <input
                              type="text"
                              placeholder="Contoh: unsigned_preset"
                              value={uploadPreset}
                              onChange={e => handleSaveCloudinaryConfig(cloudName, e.target.value)}
                              className="w-full px-2 py-1 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded"
                            />
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1.5">
                          💡 Jika Cloud Name & Preset diisi, tombol Upload akan otomatis mengunggah gambar langsung ke Cloudinary dan menyimpan link HTTPS-nya.
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setInstName(DEFAULT_INST_NAME);
                          setInstSub(DEFAULT_INST_SUB);
                          setInstAddress(DEFAULT_INST_ADDRESS);
                          setInstContact(DEFAULT_INST_CONTACT);
                          setLogoUrl('');
                          setSecondaryLogoUrl('');
                        }}
                        className="text-[11px] text-slate-500 hover:text-emerald-600 flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset Kop Surat Ke Default
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* CUSTOM TANDA TANGAN ACCORDION CARD */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowCustomSig(!showCustomSig)}
                  className="w-full p-4 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition text-left"
                >
                  <div className="flex items-center gap-2">
                    <PenTool className="w-4 h-4 text-emerald-600" />
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider block">
                        Pengaturan Tanda Tangan & Lokasi (Custom Signature)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Ubah Kota, Jabatan Penanda Tangan Kiri & Kanan
                      </span>
                    </div>
                  </div>
                  {showCustomSig ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {showCustomSig && (
                  <div className="p-4 border-t border-slate-200 dark:border-slate-700 space-y-3 bg-white dark:bg-slate-800">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        Kota / Tempat Tanda Tangan
                      </label>
                      <input
                        type="text"
                        value={signatureCity}
                        onChange={e => setSignatureCity(e.target.value)}
                        placeholder="Contoh: Bangka Belitung, Jakarta, Semarang"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white font-medium"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                          Judul TTD Kiri (Opsional)
                        </label>
                        <input
                          type="text"
                          value={signatureLeftTitle}
                          onChange={e => setSignatureLeftTitle(e.target.value)}
                          placeholder="Kosongkan untuk otomatis (Pembayar/Vendor)"
                          className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                          Judul TTD Kanan (Opsional)
                        </label>
                        <input
                          type="text"
                          value={signatureRightTitle}
                          onChange={e => setSignatureRightTitle(e.target.value)}
                          placeholder="Contoh: Mengetahui / Verifikator Yayasan"
                          className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase mb-1">
                        Nama Penanda Tangan Kanan
                      </label>
                      <input
                        type="text"
                        value={officerName}
                        onChange={e => setOfficerName(e.target.value)}
                        placeholder="Contoh: Ikhwan Fadhilah"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white font-bold"
                      />
                    </div>
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSignatureCity('Bangka Belitung');
                          setSignatureLeftTitle('');
                          setSignatureRightTitle('');
                          setOfficerName('Ikhwan Fadhilah');
                        }}
                        className="text-[11px] text-slate-500 hover:text-emerald-600 flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset Tanda Tangan Ke Default
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* FORM CARD */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4 mb-5">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-emerald-600" />
                    {transactionType === 'penerimaan'
                      ? 'Form Kwitansi Penerimaan Uang'
                      : transactionType === 'pengeluaran'
                      ? 'Form Pengeluaran Kas (Yayasan Bayar ke Pihak Luar)'
                      : 'Form Invoice Tagihan Dari Vendor Ke Yayasan'}
                  </h2>
                  <button
                    onClick={resetForm}
                    className="text-xs text-slate-500 hover:text-emerald-600 flex items-center gap-1 transition"
                    title="Reset Form ke awal"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset Form
                  </button>
                </div>

                <div className="space-y-4">
                  {/* No Nota & Tanggal */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        No. Dokumen / Dokumen
                      </label>
                      <input
                        type="text"
                        value={notaNumber}
                        onChange={e => setNotaNumber(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Tanggal Dokumen
                      </label>
                      <input
                        type="date"
                        value={date}
                        onChange={e => setDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Dynamic Fields Based On Transaction Type */}
                  {transactionType === 'penerimaan' ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            Nama Santri / Pembayar <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: Muhammad Raihan"
                            value={payerName}
                            onChange={e => setPayerName(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            NIS / ID Santri (Opsional)
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: 20250912"
                            value={studentId}
                            onChange={e => setStudentId(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            Kelas / Unit
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: 8A - SMPITA"
                            value={className}
                            onChange={e => setClassName(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            No. HP Wali Santri
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: 08123456789"
                            value={phone}
                            onChange={e => setPhone(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </>
                  ) : transactionType === 'pengeluaran' ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            Nama Penerima / Vendor (Pihak Luar) <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: CV Media Pratama / Pak Ahmad"
                            value={payerName}
                            onChange={e => setPayerName(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            No. Telepon / Kontak Vendor
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: 081122334455"
                            value={phone}
                            onChange={e => setPhone(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                          Info Rekening / Bank Vendor (Jika Transfer)
                        </label>
                        <input
                          type="text"
                          placeholder="Contoh: Bank Syariah Indonesia (BSI) 7123456789 a.n CV Media"
                          value={recipientBankInfo}
                          onChange={e => setRecipientBankInfo(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                        />
                      </div>
                    </>
                  ) : (
                    /* TAGIHAN (INVOICE VENDOR TO YAYASAN) */
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            Nama Pihak Penagih / Vendor <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: PT Bangun Bersama / Toko Sarana"
                            value={payerName}
                            onChange={e => setPayerName(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            Jatuh Tempo Pembayaran (Due Date)
                          </label>
                          <input
                            type="date"
                            value={dueDate}
                            onChange={e => setDueDate(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            Ditagihkan Kepada (Bill To)
                          </label>
                          <input
                            type="text"
                            placeholder="Yayasan At-Tauhid Bangka Belitung"
                            value={className || instName}
                            onChange={e => setClassName(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                            No. Rekening Pembayaran Vendor
                          </label>
                          <input
                            type="text"
                            placeholder="BSI 700112233 a.n PT Bangun Bersama"
                            value={recipientBankInfo}
                            onChange={e => setRecipientBankInfo(e.target.value)}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {/* Kategori, Metode & Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Kategori Transaksi
                      </label>
                      <select
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                      >
                        {transactionType === 'penerimaan' ? (
                          <>
                            <option value="SPP Bulanan">SPP Bulanan</option>
                            <option value="Uang Pangkal / Daftar Ulang">Uang Pangkal / Daftar Ulang</option>
                            <option value="Pemesanan Buku & Seragam">Pemesanan Buku & Seragam</option>
                            <option value="Infaq / Donasi Basri">Infaq / Donasi Basri</option>
                            <option value="Uang Kegiatan & Ujian">Uang Kegiatan & Ujian</option>
                            <option value="Lain-lain">Lain-lain</option>
                          </>
                        ) : transactionType === 'pengeluaran' ? (
                          <>
                            <option value="Pembelian Alat & Pengadaan">Pembelian Alat & Pengadaan</option>
                            <option value="Honorarium / Jasa Profesional">Honorarium / Jasa Profesional</option>
                            <option value="Konsumsi & Operasional KBM">Konsumsi & Operasional KBM</option>
                            <option value="Pemeliharaan & Gedung">Pemeliharaan & Gedung</option>
                            <option value="Kegiatan & Event Santri">Kegiatan & Event Santri</option>
                            <option value="Pengeluaran Lainnya">Pengeluaran Lainnya</option>
                          </>
                        ) : (
                          <>
                            <option value="Tagihan Supplier Buku / Seragam">Tagihan Supplier Buku / Seragam</option>
                            <option value="Tagihan Listrik / Air / Internet">Tagihan Listrik / Air / Internet</option>
                            <option value="Tagihan Pekerjaan Jasa & Kontraktor">Tagihan Pekerjaan Jasa & Kontraktor</option>
                            <option value="Tagihan Vendor Operasional">Tagihan Vendor Operasional</option>
                            <option value="Tagihan Lain-lain">Tagihan Lain-lain</option>
                          </>
                        )}
                      </select>
                      {isCustomCategory && (
                        <div className="mt-2">
                          <input
                            type="text"
                            placeholder="Ketik Nama Kategori Custom (misal: Tagihan Pembuatan Banner, Wakaf, dll.)"
                            value={customCategory}
                            onChange={e => setCustomCategory(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-500 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white font-medium"
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Metode Pembayaran
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={e => setPaymentMethod(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                      >
                        <option value="Transfer Bank">Transfer Bank</option>
                        <option value="Tunai / Cash">Tunai / Cash</option>
                        <option value="Cek / Giro">Cek / Giro</option>
                        <option value="QRIS / Hijrah Pay">QRIS / Hijrah Pay</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Status Pembayaran
                      </label>
                      <select
                        value={status}
                        onChange={e => setStatus(e.target.value as any)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                      >
                        <option value="Lunas">Lunas</option>
                        <option value="DP / Cicilan">DP / Cicilan</option>
                        <option value="Belum Lunas">Belum Lunas</option>
                        <option value="Menunggu Pembayaran">Menunggu Pembayaran</option>
                      </select>
                    </div>
                  </div>

                  {/* Items Dynamic Table */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Rincian Item Pembayaran / Tagihan
                      </label>
                      <button
                        type="button"
                        onClick={handleAddItem}
                        className="text-xs bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 px-2.5 py-1 rounded-md font-medium flex items-center gap-1 transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Tambah Item
                      </button>
                    </div>

                    <div className="space-y-2">
                      {items.map((item, index) => (
                        <div key={item.id} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                          <span className="text-xs font-semibold text-slate-400 w-5 text-center">{index + 1}</span>
                          <input
                            type="text"
                            placeholder="Deskripsi Item / Barang / Jasa"
                            value={item.description}
                            onChange={e => handleItemChange(item.id, 'description', e.target.value)}
                            className="flex-1 px-2.5 py-1.5 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded text-slate-900 dark:text-white"
                          />
                          <input
                            type="number"
                            min="1"
                            placeholder="Qty"
                            value={item.qty}
                            onChange={e => handleItemChange(item.id, 'qty', parseInt(e.target.value) || 1)}
                            className="w-16 px-2 py-1.5 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded text-center text-slate-900 dark:text-white"
                          />
                          <div className="relative flex-1 min-w-[130px]">
                            <span className="absolute left-3 top-2 text-xs font-semibold text-slate-400 dark:text-slate-500 pointer-events-none select-none z-10">
                              Rp
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="1000"
                              placeholder="0"
                              value={item.price === 0 ? '' : item.price}
                              onChange={e => {
                                const val = e.target.value;
                                handleItemChange(item.id, 'price', val === '' ? 0 : parseFloat(val) || 0);
                              }}
                              className="w-full pl-9 pr-3 py-1.5 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="text-slate-400 hover:text-red-500 p-1.5 transition"
                            title="Hapus Item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Diskon & Petugas & Custom Judul TTD */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Diskon / Potongan (Rp)
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-2.5 text-xs font-semibold text-slate-400 dark:text-slate-500 pointer-events-none select-none z-10">
                          Rp
                        </span>
                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={discount === 0 ? '' : discount}
                          onChange={e => {
                            const val = e.target.value;
                            setDiscount(val === '' ? 0 : parseFloat(val) || 0);
                          }}
                          className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white font-medium"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Nama Penanda Tangan Kanan (Verifikator / Bendahara)
                      </label>
                      <input
                        type="text"
                        value={officerName}
                        onChange={e => setOfficerName(e.target.value)}
                        placeholder="Contoh: Ikhwan Fadhilah"
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Judul TTD Kiri (Penagih / Vendor / Pembayar)
                      </label>
                      <input
                        type="text"
                        value={signatureLeftTitle}
                        onChange={e => setSignatureLeftTitle(e.target.value)}
                        placeholder={
                          transactionType === 'penerimaan'
                            ? 'Pembayar / Wali Santri,'
                            : transactionType === 'pengeluaran'
                            ? 'Penerima Uang (Vendor/Pihak Luar),'
                            : 'Pihak Penagih (Vendor),'
                        }
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                      />
                      <span className="text-[11px] text-slate-400 mt-0.5 block">
                        Dapat diubah (contoh: Pihak Penagih (Trusa Media), Supplier, dll.)
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                        Judul TTD Kanan (Verifikator / Bendahara)
                      </label>
                      <input
                        type="text"
                        value={signatureRightTitle}
                        onChange={e => setSignatureRightTitle(e.target.value)}
                        placeholder={
                          transactionType === 'penerimaan'
                            ? 'Bendahara Penerima,'
                            : transactionType === 'pengeluaran'
                            ? 'Disetujui Bendahara Yayasan,'
                            : 'Mengetahui / Verifikator Yayasan,'
                        }
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                      />
                      <span className="text-[11px] text-slate-400 mt-0.5 block">
                        Dapat diubah (contoh: Disetujui Kepala Sekolah, Ketua Yayasan, dll.)
                      </span>
                    </div>
                  </div>

                  {/* Catatan / Keterangan */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Catatan / Pesan Tambahan
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                    />
                  </div>

                  {/* Total & Action Buttons */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-700 flex flex-col gap-3">
                    <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900">
                      <div>
                        <div className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Total Nominal</div>
                        <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                          Rp {calculateTotal().toLocaleString('id-ID')}
                        </div>
                      </div>
                      <div className="text-right max-w-xs">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                          "{formatTerbilangRupiah(calculateTotal())}"
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleSaveNota}
                        className="flex-1 bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white font-medium px-3.5 py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition"
                      >
                        <Save className="w-4 h-4" /> Simpan
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadPDF}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-3.5 py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition"
                      >
                        <Download className="w-4 h-4" /> Unduh PDF
                      </button>
                      <button
                        type="button"
                        onClick={handlePrint}
                        className="bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 p-2.5 rounded-xl transition"
                        title="Cetak via Printer Browser"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyWA}
                        className="bg-emerald-50 dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 p-2.5 rounded-xl transition"
                        title="Salin Pesan WhatsApp"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Live Interactive Printable Preview */}
            <div className="lg:col-span-6">
              <div className="sticky top-6">
                <div className="no-print flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Preview Dokumen Resmi (Printable)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleCopyWA}
                      className="text-xs bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition"
                    >
                      <Copy className="w-3.5 h-3.5" /> Salin WA
                    </button>
                    <button
                      onClick={handleDownloadPDF}
                      className="text-xs bg-emerald-600 text-white hover:bg-emerald-700 px-3.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 shadow-sm transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Unduh PDF
                    </button>
                  </div>
                </div>

                {/* THE PRINTABLE DYNAMIC DOKUMEN CONTAINER */}
                <div
                  id="printable-nota"
                  className="bg-white text-slate-900 rounded-2xl p-8 shadow-xl border border-slate-200 relative overflow-hidden"
                >
                  {/* Stempel Status Waterproof Badge */}
                  <div className="absolute top-5 right-5 pointer-events-none">
                    {activeNota.status === 'Lunas' ? (
                      <div className="transform rotate-[-12deg] opacity-90 select-none drop-shadow-xs">
                        <svg width="115" height="115" viewBox="0 0 100 100" className="text-red-600 fill-current">
                          <defs>
                            {/* Top Arc: Left to Right along Top */}
                            <path id="stampTopArc" d="M 16,50 A 34,34 0 0,1 84,50" fill="none" />
                            {/* Bottom Arc: Left to Right along Bottom (Upright Text!) */}
                            <path id="stampBottomArc" d="M 16,50 A 34,34 0 0,0 84,50" fill="none" />
                          </defs>

                          {/* Outer & Inner Circles */}
                          <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="2.8" />
                          <circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" strokeWidth="1.2" />

                          {/* Top Arc Text: JAZAAKUMULLAHU */}
                          <text fontSize="7.2" fontWeight="900" fill="currentColor" letterSpacing="0.8">
                            <textPath href="#stampTopArc" startOffset="50%" textAnchor="middle">
                              JAZAAKUMULLAHU
                            </textPath>
                          </text>

                          {/* Center LUNAS Box Lines */}
                          <line x1="9" y1="36" x2="91" y2="36" stroke="currentColor" strokeWidth="1.5" />
                          <line x1="9" y1="38" x2="91" y2="38" stroke="currentColor" strokeWidth="0.8" />
                          
                          <text x="50" y="56" fontSize="18.5" fontWeight="900" textAnchor="middle" fill="currentColor" className="font-black tracking-widest">
                            LUNAS
                          </text>
                          
                          <line x1="9" y1="62" x2="91" y2="62" stroke="currentColor" strokeWidth="0.8" />
                          <line x1="9" y1="64" x2="91" y2="64" stroke="currentColor" strokeWidth="1.5" />

                          {/* Bottom Arc Text: KHAYROO (Upright & Right-Side Up!) */}
                          <text fontSize="8" fontWeight="900" fill="currentColor" letterSpacing="1.2">
                            <textPath href="#stampBottomArc" startOffset="50%" textAnchor="middle">
                              KHAYROO
                            </textPath>
                          </text>
                        </svg>
                      </div>
                    ) : activeNota.status === 'DP / Cicilan' ? (
                      <div className="border-4 border-amber-600 text-amber-600 font-extrabold uppercase text-xs px-3 py-1.5 rounded-lg transform rotate-[-12deg] opacity-80 tracking-widest">
                        DP / CICILAN
                      </div>
                    ) : activeNota.status === 'Menunggu Pembayaran' ? (
                      <div className="border-4 border-purple-600 text-purple-600 font-extrabold uppercase text-xs px-3 py-1.5 rounded-lg transform rotate-[-12deg] opacity-80 tracking-widest">
                        TAGIHAN VENDOR
                      </div>
                    ) : (
                      <div className="border-4 border-red-500 text-red-500 font-extrabold uppercase text-xs px-3 py-1.5 rounded-lg transform rotate-[-12deg] opacity-80 tracking-widest">
                        BELUM LUNAS
                      </div>
                    )}
                  </div>

                  {/* Header Nota / Dynamic Kop Surat */}
                  <div className="border-b-2 border-slate-800 pb-4 mb-6">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        {activeNota.logoUrl ? (
                          <img
                            src={activeNota.logoUrl}
                            alt="Logo Utama"
                            className="max-h-20 max-w-[180px] w-auto object-contain shrink-0 rounded"
                          />
                        ) : (
                          <div className="p-3 bg-emerald-100 rounded-xl text-emerald-700 shrink-0">
                            <Building className="w-6 h-6" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h2 className="text-xl font-black text-slate-900 tracking-tight leading-tight">
                            {activeNota.instName || DEFAULT_INST_NAME}
                          </h2>
                          {(activeNota.instSub || DEFAULT_INST_SUB) && (
                            <h3 className="text-sm font-semibold text-emerald-800">
                              {activeNota.instSub || DEFAULT_INST_SUB}
                            </h3>
                          )}
                          {(activeNota.instAddress || DEFAULT_INST_ADDRESS) && (
                            <p className="text-xs text-slate-500 mt-1 max-w-md">
                              {activeNota.instAddress || DEFAULT_INST_ADDRESS}
                            </p>
                          )}
                          {(activeNota.instContact || DEFAULT_INST_CONTACT) && (
                            <p className="text-[11px] text-slate-500">
                              {activeNota.instContact || DEFAULT_INST_CONTACT}
                            </p>
                          )}
                        </div>
                      </div>

                      {activeNota.secondaryLogoUrl && (
                        <div className="shrink-0 flex items-center justify-end">
                          <img
                            src={activeNota.secondaryLogoUrl}
                            alt="Logo Pihak Kedua / Vendor"
                            className="max-h-20 max-w-[200px] w-auto object-contain rounded"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Title & Metadata */}
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h1 className="text-lg font-bold uppercase tracking-wider text-slate-800">
                        {activeNota.transactionType === 'penerimaan'
                          ? 'KWITANSI PENERIMAAN PEMBAYARAN'
                          : activeNota.transactionType === 'pengeluaran'
                          ? 'BUKTI PENGELUARAN KAS / VOUCHER'
                          : 'INVOICE / NOTA TAGIHAN VENDOR'}
                      </h1>
                      <span className="inline-block text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded mt-1">
                        {activeNota.notaNumber}
                      </span>
                    </div>
                    <div className="text-right text-xs space-y-0.5">
                      <div><span className="text-slate-400">Tanggal:</span> <strong className="text-slate-800">{formatDisplayDate(activeNota.date)}</strong></div>
                      {activeNota.transactionType === 'tagihan' && (
                        <div><span className="text-slate-400">Jatuh Tempo:</span> <strong className="text-purple-700">{formatDisplayDate(activeNota.dueDate)}</strong></div>
                      )}
                      <div><span className="text-slate-400">Kategori:</span> <strong className="text-slate-800">{activeNota.category}</strong></div>
                      <div><span className="text-slate-400">Metode:</span> <strong className="text-slate-800">{activeNota.paymentMethod}</strong></div>
                    </div>
                  </div>

                  {/* Detail Pembayar / Penerima / Vendor */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 mb-6 text-xs grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                        {activeNota.transactionType === 'penerimaan'
                          ? 'Telah Diterima Dari:'
                          : activeNota.transactionType === 'pengeluaran'
                          ? 'Dibayarkan Kepada (Penerima):'
                          : 'Penagih / Vendor (Bill From):'}
                      </span>
                      <strong className="text-sm font-bold text-slate-900 block mt-0.5">
                        {activeNota.payerName || '-'}
                      </strong>
                      {activeNota.className && activeNota.transactionType === 'penerimaan' && (
                        <span className="text-slate-600 block mt-0.5">Kelas: {activeNota.className}</span>
                      )}
                      {activeNota.recipientBankInfo && (
                        <span className="text-slate-600 block mt-0.5">Rekening: {activeNota.recipientBankInfo}</span>
                      )}
                    </div>
                    <div>
                      {activeNota.transactionType === 'tagihan' && (
                        <div>
                          <span className="text-slate-400 block text-[10px] uppercase font-semibold">Ditagihkan Kepada (Bill To):</span>
                          <strong className="text-sm font-bold text-slate-900 block mt-0.5">
                            {activeNota.className || activeNota.instName || DEFAULT_INST_NAME}
                          </strong>
                        </div>
                      )}
                      {activeNota.studentId && (
                        <span className="text-slate-600 block">NIS / ID: {activeNota.studentId}</span>
                      )}
                      {activeNota.phone && (
                        <span className="text-slate-600 block mt-0.5">No. HP: {activeNota.phone}</span>
                      )}
                    </div>
                  </div>

                  {/* Table Rincian Pembayaran */}
                  <table className="w-full text-xs border-collapse mb-6">
                    <thead>
                      <tr className="border-b-2 border-slate-800 text-slate-700">
                        <th className="text-left py-2 font-bold uppercase w-8">No</th>
                        <th className="text-left py-2 font-bold uppercase">Deskripsi Item / Keperluan</th>
                        <th className="text-center py-2 font-bold uppercase w-16">Qty</th>
                        <th className="text-right py-2 font-bold uppercase w-28">Harga Satuan</th>
                        <th className="text-right py-2 font-bold uppercase w-32">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {activeNota.items.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td className="py-2.5 font-medium text-slate-500">{idx + 1}</td>
                          <td className="py-2.5 font-semibold text-slate-800">{item.description || 'Pembayaran'}</td>
                          <td className="py-2.5 text-center text-slate-600">{item.qty}</td>
                          <td className="py-2.5 text-right text-slate-600">Rp {item.price.toLocaleString('id-ID')}</td>
                          <td className="py-2.5 text-right font-bold text-slate-900">
                            Rp {(item.qty * item.price).toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Summary & Terbilang */}
                  <div className="border-t border-slate-200 pt-4 mb-6">
                    <div className="flex justify-between items-start">
                      <div className="max-w-xs pr-4">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Terbilang:</span>
                        <p className="text-xs font-semibold italic text-slate-800 bg-slate-50 p-2.5 rounded-lg border border-slate-200 mt-1">
                          "{formatTerbilangRupiah(totalCalculated)}"
                        </p>
                        {activeNota.notes && (
                          <p className="text-[11px] text-slate-500 mt-2">
                            <strong>Catatan:</strong> {activeNota.notes}
                          </p>
                        )}
                      </div>

                      <div className="text-right text-xs space-y-1.5 min-w-[200px]">
                        {activeNota.discount > 0 && (
                          <div className="flex justify-between text-slate-500">
                            <span>Diskon / Potongan:</span>
                            <span>- Rp {activeNota.discount.toLocaleString('id-ID')}</span>
                          </div>
                        )}
                        <div className="flex justify-between items-center pt-2 border-t border-slate-800 text-sm font-extrabold text-slate-900">
                          <span>TOTAL NOMINAL:</span>
                          <span className="text-emerald-700 text-base">
                            Rp {totalCalculated.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic Custom Signature Section */}
                  <div className="grid grid-cols-2 gap-8 pt-6 mt-8 border-t border-dashed border-slate-300 text-xs">
                    {/* Left Signature Column */}
                    <div className="text-center flex flex-col justify-between h-full">
                      <div>
                        <span className="text-slate-500 block mb-1 opacity-0 select-none pointer-events-none" aria-hidden="true">
                          {activeNota.signatureCity || 'Bangka Belitung'}, {formatDisplayDate(activeNota.date)}
                        </span>
                        <span className="text-slate-500 block">
                          {activeNota.signatureLeftTitle || 
                            (activeNota.transactionType === 'penerimaan'
                              ? 'Pembayar / Wali Santri,'
                              : activeNota.transactionType === 'pengeluaran'
                              ? 'Penerima Uang (Vendor/Pihak Luar),'
                              : 'Pihak Penagih (Vendor),')}
                        </span>
                      </div>

                      <div className="mt-12">
                        <div className="border-b border-slate-400 w-36 mx-auto"></div>
                        <span className="text-[11px] font-semibold text-slate-700 block mt-1">
                          {activeNota.payerName || '-'}
                        </span>
                      </div>
                    </div>

                    {/* Right Signature Column */}
                    <div className="text-center flex flex-col justify-between h-full">
                      <div>
                        <span className="text-slate-500 block mb-1">
                          {activeNota.signatureCity || 'Bangka Belitung'}, {formatDisplayDate(activeNota.date)}
                        </span>
                        <span className="text-slate-500 block">
                          {activeNota.signatureRightTitle || 
                            (activeNota.transactionType === 'penerimaan'
                              ? 'Bendahara Penerima,'
                              : activeNota.transactionType === 'pengeluaran'
                              ? 'Disetujui Bendahara Yayasan,'
                              : 'Mengetahui / Verifikator Yayasan,')}
                        </span>
                      </div>

                      <div className="mt-12">
                        <div className="border-b border-slate-400 w-36 mx-auto"></div>
                        <span className="text-[11px] font-bold text-slate-800 block mt-1">
                          {activeNota.officerName || 'Ikhwan Fadhilah'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer Note */}
                  <div className="mt-8 text-center text-[10px] text-slate-400 border-t border-slate-100 pt-3">
                    Dokumen resmi diterbitkan oleh {activeNota.instName || DEFAULT_INST_NAME}.
                  </div>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* TAB 2: HISTORY NOTA */}
        {activeTab === 'history' && (
          <div className="no-print space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <History className="w-5 h-5 text-emerald-600" /> Riwayat Transaksi & Invoice
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Daftar kwitansi penerimaan, pengeluaran kas, dan invoice tagihan vendor.
                  </p>
                </div>

                <div className="relative min-w-[260px]">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari No. Dokumen, Pihak Terkait, Kategori..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
                  <FileText className="w-12 h-12 text-slate-500 dark:text-slate-400 mx-auto mb-3" />
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Belum Ada Riwayat Dokumen</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                    Seluruh transaksi penerimaan, pengeluaran, dan invoice tagihan yang disimpan akan muncul di sini.
                  </p>
                  <button
                    onClick={() => setActiveTab('create')}
                    className="mt-4 bg-emerald-600 text-white text-xs font-medium px-4 py-2 rounded-xl hover:bg-emerald-700 transition"
                  >
                    Buat Dokumen Pertama
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="px-4 py-3">Tipe</th>
                        <th className="px-4 py-3">No. Dokumen</th>
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3">Pihak Terkait / Vendor</th>
                        <th className="px-4 py-3">Kategori</th>
                        <th className="px-4 py-3">Total Nominal</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {filteredHistory.map(nota => {
                        const total = nota.items.reduce((acc, it) => acc + (it.qty * it.price), 0) - nota.discount;
                        return (
                          <tr key={nota.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition">
                            <td className="px-4 py-3.5">
                              <span className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                nota.transactionType === 'penerimaan'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : nota.transactionType === 'pengeluaran'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-purple-100 text-purple-700'
                              }`}>
                                {nota.transactionType === 'penerimaan' ? 'Penerimaan' : nota.transactionType === 'pengeluaran' ? 'Pengeluaran' : 'Tagihan Vendor'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-mono font-medium text-emerald-600 dark:text-emerald-400">
                              {nota.notaNumber}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 text-xs">
                              {formatDisplayDate(nota.date)}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-slate-900 dark:text-white">{nota.payerName}</div>
                              {nota.className && (
                                <span className="text-xs text-slate-400">{nota.className}</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300 text-xs">
                              {nota.category}
                            </td>
                            <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white">
                              Rp {total.toLocaleString('id-ID')}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                                nota.status === 'Lunas'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                                  : nota.status === 'DP / Cicilan'
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300'
                                  : nota.status === 'Menunggu Pembayaran'
                                  ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300'
                                  : 'bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300'
                              }`}>
                                {nota.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleEditNota(nota)}
                                  className="p-1.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-slate-700 rounded-lg transition"
                                  title="Edit Dokumen Ini"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDuplicateNota(nota)}
                                  className="p-1.5 text-purple-600 hover:text-purple-700 hover:bg-purple-50 dark:hover:bg-slate-700 rounded-lg transition"
                                  title="Duplikat / Copy Sebagai Dokumen Baru"
                                >
                                  <CopyPlus className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    setPreviewNota(nota);
                                    setActiveTab('create');
                                    setTimeout(() => handleDownloadPDF(), 300);
                                  }}
                                  className="p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-slate-700 rounded-lg transition"
                                  title="Unduh PDF Langsung"
                                >
                                  <Download className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    setPreviewNota(nota);
                                    setActiveTab('create');
                                  }}
                                  className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-700 rounded-lg transition"
                                  title="Pratinjau Nota"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteHistory(nota.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-slate-700 rounded-lg transition"
                                  title="Hapus Nota"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default NotaPembayaranPage;
