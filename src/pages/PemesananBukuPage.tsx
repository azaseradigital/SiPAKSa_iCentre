import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import {
  BookOpen, Plus, Search, Download, Printer, Trash2, Edit, FileSpreadsheet,
  CheckCircle2, Clock, RefreshCw, X, ChevronDown, Filter
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { useStudentData } from '@/hooks/useStudentData';
// Katalog & pesanan buku diniyah kini tersimpan di Cloudflare D1 lewat rute /api/docs.
// Koleksi = nama node RTDB lama; tiap unsur daftar menjadi satu dokumen (id = kunci item),
// sehingga baca root lewat rtdbShim menghasilkan bentuk yang sama seperti sebelumnya.
import { ref, get } from '@/services/d1/rtdbShim';
import { docsApi } from '@/services/d1/docStore';

const KATALOG_COLLECTION = 'katalog_buku_diniyah';
const PESANAN_COLLECTION = 'pesanan_buku_diniyah';

// ── Konfigurasi buku dan harga ──────────────────────────────────────────────
export interface ItemBuku {
  kode: string;
  label: string;
  harga: number;
}

export const DEFAULT_DAFTAR_BUKU: ItemBuku[] = [
  { kode: 'ABY',            label: 'ABY',                          harga: 130000 },
  { kode: 'FIKIH',          label: 'Fikih Matan Abu Syuja',        harga: 80000  },
  { kode: 'HADIST',         label: 'Silsilah Hadist 1',            harga: 37000  },
  { kode: 'JURUMIYYAH',     label: 'Syarah Matan Jurumiyyah',      harga: 40000  },
  { kode: 'TASRIF',         label: 'Tasrif Hasan bin Ahmad',       harga: 34000  },
  { kode: 'QOULU',          label: 'Qoulu Sadid',                  harga: 30000  },
  { kode: 'DURUS',          label: 'Durus Menal Quran',            harga: 32000  },
  { kode: 'FIRQOTUN',       label: 'Al Firqotun Najiyyah',         harga: 19000  },
  { kode: 'TARIKH',         label: 'Tarikh',                       harga: 60000  },
  { kode: 'DZIKIR',         label: 'Dzikir Pagi Sore',             harga: 9000   },
];

const KATALOG_STORAGE_KEY = 'katalog_buku_diniyah_v1';

export const loadKatalogBuku = (): ItemBuku[] => {
  try {
    const raw = localStorage.getItem(KATALOG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_DAFTAR_BUKU;
};

// ── Helper D1 (/api/docs) untuk daftar yang dulu di-set pada node akar RTDB ──
// Shim menolak set() pada path satu segmen (akar koleksi), jadi tiap unsur
// daftar ditulis sebagai dokumen sendiri: id dokumen = kunci item. Membaca
// root-nya (get(ref(col))) menyusun kembali bentuk array/objek seperti dahulu.
type DocRowItem = Record<string, any>;

/** Ambil seluruh isi satu koleksi sebagai daftar. */
const bacaDaftarDariD1 = async <T,>(collection: string): Promise<T[]> => {
  const snap = await get(ref(collection));
  const val = snap.val();
  if (Array.isArray(val)) return val as T[];
  if (val && typeof val === 'object') {
    const values = Object.values(val);
    // Warisan bila seluruh daftar pernah ditulis sebagai SATU dokumen (nilainya array).
    if (values.length === 1 && Array.isArray(values[0])) return values[0] as T[];
    return values as T[];
  }
  return [];
};

/**
 * Tulis daftar menjadi dokumen per item + hapus dokumen yang tidak lagi ada.
 * `idFor` memilih id dokumen; pakai indeks bila item tidak punya kunci alamiah
 * (id numerik rapat 0..n-1 membuat baca root menghasilkan array, persis RTDB).
 */
const tulisDaftarKeD1 = async <T extends object>(
  collection: string,
  list: T[],
  idFor: (item: T, index: number) => string,
): Promise<void> => {
  const items = list.map(
    (item, i) => ({ ...item, id: idFor(item, i) }) as unknown as DocRowItem,
  ) as Array<Record<string, unknown>>;
  const wanted = new Set(items.map(it => String(it.id)));
  // Daftar id lama diambil sebagai metadata saja (murah) dengan pagina penuh,
  // supaya penghapusan sisa tetap benar walau koleksinya membesar.
  const existing = await docsApi.list(collection, { meta: true, limit: 5000 }).catch(() => []);
  await docsApi.upsertMany(collection, items);
  const stale = existing.map(r => String(r.id)).filter(id => !wanted.has(id));
  if (stale.length) await docsApi.removeMany(collection, stale);
};

export const saveKatalogBuku = async (list: ItemBuku[]) => {
  try {
    localStorage.setItem(KATALOG_STORAGE_KEY, JSON.stringify(list));
    await tulisDaftarKeD1(KATALOG_COLLECTION, list, (_item, i) => String(i));
  } catch (e) {
    console.error('Error saving catalog to D1:', e);
  }
};

/** Baca katalog dari D1; null bila koleksi masih kosong. */
export const loadKatalogDariD1 = async (): Promise<ItemBuku[] | null> => {
  const rows = await bacaDaftarDariD1<ItemBuku & { id?: string }>(KATALOG_COLLECTION);
  const list = rows
    .filter(b => b && typeof b === 'object' && String(b.kode || '').trim())
    .map((b) => {
      const { id: _id, ...rest } = b as DocRowItem;
      return rest as ItemBuku;
    });
  return list.length > 0 ? list : null;
};


// Expose alias untuk kompatibilitas
export const DAFTAR_BUKU = loadKatalogBuku();

export const LEMBAGA_OPTIONS = ['MTA', 'SMPITA', 'SMAITA', 'SDITA'];
export const STATUS_OPTIONS   = ['Belum Bayar', 'Sudah Bayar', 'Sudah Diterima'];

// ── Tipe data ────────────────────────────────────────────────────────────────
export interface PesananBuku {
  id: string;
  no?: number;
  nik: string;
  nama: string;
  kelas: string;
  lembaga: string;
  buku: Record<string, boolean>;   // kode → dipilih?
  jumlah: number;
  status: string;
  tanggal: string;
  dicatatOleh?: string;
}

// ── Helper: hitung total harga ───────────────────────────────────────────────
const hitungJumlah = (buku: Record<string, boolean>, catalog: ItemBuku[] = loadKatalogBuku()) =>
  catalog.filter(b => buku[b.kode]).reduce((s, b) => s + b.harga, 0);

const formatRp = (n: number) =>
  'Rp' + n.toLocaleString('id-ID');


// ── Google Apps Script API ────────────────────────────────────────────────────
// Setelah deploy Apps Script, isi URL di sini:
// Extensions > Apps Script > Deploy > New deployment > Web App
// Execute as: Me | Who has access: Anyone
// Salin URL deployment dan paste ke variabel ini:
const APPS_SCRIPT_URL = import.meta.env.VITE_APPS_SCRIPT_BUKU_URL || 'https://script.google.com/macros/s/AKfycbwN6IhXLo5hxl3XQDV6kUjJ92tOUT8zaExKnPTTzD1s75VRaMtGuTBRaRD2y20BL1tp/exec';

// ── Helper penyimpanan D1 untuk Pesanan Buku (dulu RTDB) ─────────────────────
/**
 * Id dokumen = kunci pesanan. Kunci dari Google Sheets dipakai apa adanya;
 * karakter yang tidak aman untuk path dibuang agar tetap menjadi SATU id
 * (mis. 'P1701234567890'). Bila item tidak punya id, pakai indeksnya.
 */
const idDokPesanan = (item: PesananBuku, index: number): string => {
  const raw = String(item.id ?? '').trim();
  const safe = raw.replace(/[\/?#\s]/g, '_');
  return safe && safe !== 'undefined' && safe !== 'null' ? safe : String(index);
};

export const loadPesananFirebase = async (): Promise<PesananBuku[]> => {
  try {
    const list = await bacaDaftarDariD1<PesananBuku>(PESANAN_COLLECTION);
    const bersih = list.filter(p => p && typeof p === 'object');
    // Nomor urut ('no') adalah urutan Google Sheets — pulihkan supaya tabel tampil
    // sama seperti saat node RTDB menyimpannya sebagai array.
    if (bersih.length > 1 && bersih.every(p => typeof p.no === 'number' && !Number.isNaN(p.no))) {
      return [...bersih].sort((a, b) => Number(a.no) - Number(b.no));
    }
    return bersih;
  } catch (e) {
    console.error('Error fetching pesanan from D1:', e);
  }
  return [];
};

export const savePesananFirebase = async (data: PesananBuku[]) => {
  try {
    await tulisDaftarKeD1(PESANAN_COLLECTION, data, idDokPesanan);
  } catch (e) {
    console.error('Error saving pesanan to D1:', e);
  }
};

// Baca semua data dari Apps Script → Google Sheets
const fetchSheetData = async (): Promise<{ success: boolean; data: PesananBuku[]; error?: string }> => {
  if (!APPS_SCRIPT_URL) return { success: false, data: [], error: 'URL Apps Script belum dikonfigurasi' };
  try {
    const res = await fetch(`${APPS_SCRIPT_URL}?action=getAll`, {
      method: 'GET',
    });
    if (!res.ok) {
      return { success: false, data: [], error: `HTTP ${res.status}` };
    }
    const json = await res.json();
    if (!Array.isArray(json)) return { success: false, data: [], error: 'Response format invalid' };
    const items = json.map((item: any, idx: number): PesananBuku => ({
      ...item,
      no: idx + 1,
      jumlah: item.jumlah || hitungJumlah(item.buku || {}),
    }));
    return { success: true, data: items };
  } catch (err: any) {
    return { success: false, data: [], error: err?.message || 'CORS/Network error' };
  }
};

// ── Helper: kirim ke Apps Script via POST (text/plain untuk hindari CORS preflight) ──
const callAppsScript = async (params: Record<string, any>): Promise<any> => {
  if (!APPS_SCRIPT_URL) return { success: false, error: 'URL Apps Script belum dikonfigurasi' };
  try {
    const res = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      return { success: false, error: `HTTP ${res.status}` };
    }
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { success: false, error: 'Response bukan JSON: ' + text.slice(0, 100) };
    }
  } catch (e: any) {
    return { success: false, error: e.message || 'CORS/Network error' };
  }
};


// Kirim pesanan baru ke Apps Script
const postPesanan = async (data: Omit<PesananBuku, 'no'>): Promise<{ success: boolean; id?: string; error?: string }> => {
  return callAppsScript({ action: 'add', ...data });
};

// Update data pesanan lengkap di Google Sheets
const postUpdatePesanan = async (data: PesananBuku): Promise<{ success: boolean; error?: string }> => {
  return callAppsScript({ action: 'update', ...data });
};

// Update status di Google Sheets
const postUpdateStatus = async (id: string, status: string): Promise<boolean> => {
  const result = await callAppsScript({ action: 'updateStatus', id, status });
  return result?.success === true;
};

// Hapus baris di Google Sheets
const postHapus = async (id: string): Promise<boolean> => {
  const result = await callAppsScript({ action: 'delete', id });
  return result?.success === true;
};

// Fallback lokal
const STORAGE_KEY = 'pemesanan_buku_lokal';

const loadLokal = (): PesananBuku[] => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; }
};
const saveLokal = (data: PesananBuku[]) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

// ── Komponen utama ────────────────────────────────────────────────────────────
const PemesananBukuPage: React.FC = () => {
  const { displayName, role } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const isAdmin = ['admin','super_admin','kepala_sekolah','kesiswaan','kurikulum','tu','wali_kelas'].includes(role || '');

  // Master database santri dari Firebase
  const { students: santriMaster } = useStudentData();
  const [santriSearchQuery, setSantriSearchQuery] = useState('');
  const [showSantriDropdown, setShowSantriDropdown] = useState(false);

  const mapLembagaFromStudent = (tingkat?: string): string => {
    if (!tingkat) return 'MTA';
    const t = String(tingkat).toUpperCase();
    if (t.includes('SMA')) return 'SMAITA';
    if (t.includes('SMP')) return 'SMPITA';
    if (t.includes('SD')) return 'SDITA';
    if (t.includes('MTA')) return 'MTA';
    return 'MTA';
  };

  const filteredSantriSuggestions = useMemo(() => {
    if (!santriSearchQuery.trim()) return santriMaster.slice(0, 8);
    const q = santriSearchQuery.toLowerCase();
    return santriMaster.filter(s =>
      (s.nama && String(s.nama).toLowerCase().includes(q)) ||
      (s.nik && String(s.nik).includes(q)) ||
      (s.nis && String(s.nis).includes(q)) ||
      (s.kelas && String(s.kelas).toLowerCase().includes(q))
    ).slice(0, 10);
  }, [santriMaster, santriSearchQuery]);

  const handleSelectSantri = (s: any) => {
    setForm(prev => ({
      ...prev,
      nik: String(s.nik || s.nis || prev.nik || ''),
      nama: String(s.nama || prev.nama || ''),
      kelas: String(s.kelas || prev.kelas || ''),
      lembaga: mapLembagaFromStudent(s.tingkat || prev.lembaga),
    }));
    setSantriSearchQuery('');
    setShowSantriDropdown(false);
    toast({ title: `✅ Data santri "${s.nama}" terisi otomatis` });
  };

  // Dynamic Catalog Buku State
  const [daftarBuku, setDaftarBuku]         = useState<ItemBuku[]>(loadKatalogBuku());
  const [katalogModalOpen, setKatalogModalOpen] = useState(false);
  const [bukuForm, setBukuForm]             = useState<ItemBuku>({ kode: '', label: '', harga: 0 });
  const [editingBukuKode, setEditingBukuKode] = useState<string | null>(null);

  const handleSimpanBukuKatalog = async () => {
    if (!bukuForm.kode.trim() || !bukuForm.label.trim()) {
      toast({ title: 'Isi Kode dan Nama Buku', variant: 'destructive' });
      return;
    }
    if (bukuForm.harga <= 0) {
      toast({ title: 'Isi harga buku yang valid (> 0)', variant: 'destructive' });
      return;
    }

    const cleanKode = bukuForm.kode.trim().toUpperCase();
    let updated: ItemBuku[];

    if (editingBukuKode) {
      updated = daftarBuku.map(b => b.kode === editingBukuKode ? { ...bukuForm, kode: cleanKode } : b);
      toast({ title: `✅ Buku "${bukuForm.label}" berhasil diperbarui` });
    } else {
      if (daftarBuku.some(b => b.kode.toUpperCase() === cleanKode)) {
        toast({ title: `Kode buku "${cleanKode}" sudah ada di katalog`, variant: 'destructive' });
        return;
      }
      updated = [...daftarBuku, { ...bukuForm, kode: cleanKode }];
      toast({ title: `✅ Buku "${bukuForm.label}" ditambahkan ke katalog` });
    }

    setDaftarBuku(updated);
    await saveKatalogBuku(updated);
    setBukuForm({ kode: '', label: '', harga: 0 });
    setEditingBukuKode(null);
  };

  const handleEditBukuKatalog = (item: ItemBuku) => {
    setEditingBukuKode(item.kode);
    setBukuForm({ ...item });
  };

  const handleHapusBukuKatalog = async (kode: string) => {
    if (daftarBuku.length <= 1) {
      toast({ title: 'Katalog harus memiliki minimal 1 buku', variant: 'destructive' });
      return;
    }
    const lanjut = await confirm({
      title: 'Hapus buku ini dari katalog?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!lanjut) return;
    const updated = daftarBuku.filter(b => b.kode !== kode);
    setDaftarBuku(updated);
    await saveKatalogBuku(updated);
    toast({ title: 'Buku dihapus dari katalog' });
  };

  const handleResetKatalogDefault = async () => {
    const lanjut = await confirm({
      title: 'Kembalikan katalog ke 10 buku standar bawaan?',
      confirmLabel: 'Kembalikan',
      tone: 'danger',
    });
    if (!lanjut) return;
    setDaftarBuku(DEFAULT_DAFTAR_BUKU);
    await saveKatalogBuku(DEFAULT_DAFTAR_BUKU);
    toast({ title: 'Katalog dikembalikan ke standar bawaan' });
  };

  // State data
  const [pesanan, setPesanan]       = useState<PesananBuku[]>([]);
  const [loading, setLoading]       = useState(true);
  const [sheetError, setSheetError] = useState(false);

  // Filter
  const [search, setSearch]         = useState('');
  const [filterLembaga, setFilterLembaga] = useState('');
  const [filterStatus, setFilterStatus]   = useState('');

  // Modal tambah/edit
  const [modalOpen, setModalOpen]   = useState(false);
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [saving, setSaving]         = useState(false);
  const [savedCount, setSavedCount] = useState(0); // hitung berapa santri sudah disimpan dalam sesi modal ini

  // Form state
  const emptyForm = (): Omit<PesananBuku,'id'|'jumlah'> => ({
    nik: '', nama: '', kelas: '', lembaga: 'MTA',
    buku: Object.fromEntries(daftarBuku.map(b => [b.kode, false])),
    status: 'Belum Bayar',
    tanggal: new Date().toISOString().split('T')[0],
    dicatatOleh: displayName || '',
  });
  const [form, setForm] = useState(emptyForm());

  const handleOpenTambah = () => {
    setEditingId(null);
    setForm(emptyForm());
    setSantriSearchQuery('');
    setShowSantriDropdown(false);
    setSavedCount(0);
    setModalOpen(true);
  };

  const handleOpenEdit = (item: PesananBuku) => {
    setEditingId(item.id);
    setForm({
      nik: item.nik || '',
      nama: item.nama || '',
      kelas: item.kelas || '',
      lembaga: item.lembaga || 'MTA',
      buku: { ...item.buku },
      status: item.status || 'Belum Bayar',
      tanggal: item.tanggal || new Date().toISOString().split('T')[0],
      dicatatOleh: item.dicatatOleh || displayName || '',
    });
    setSantriSearchQuery('');
    setShowSantriDropdown(false);
    setModalOpen(true);
  };


  // ── Load data (Katalog & Pesanan) ─────────────────────────────────────────
  const loadData = async () => {
    setLoading(true);

    // 1. Ambil katalog dari D1 terlebih dahulu agar tidak tertimpa
    let activeKatalog = loadKatalogBuku();
    try {
      const fromD1 = await loadKatalogDariD1();
      if (fromD1) {
        activeKatalog = fromD1;
        setDaftarBuku(activeKatalog);
        localStorage.setItem(KATALOG_STORAGE_KEY, JSON.stringify(activeKatalog));
      } else {
        await saveKatalogBuku(DEFAULT_DAFTAR_BUKU);
      }
    } catch (e) {
      console.error('Error fetching katalog from D1:', e);
    }

    // 2. Ambil data pesanan dari D1 & Google Sheets
    const fromFirebase = await loadPesananFirebase();
    const sheetResult = await fetchSheetData();

    let loadedPesanan: PesananBuku[] = [];

    if (sheetResult.success && sheetResult.data.length > 0) {
      loadedPesanan = sheetResult.data;
      setPesanan(sheetResult.data);
      setSheetError(false);
      saveLokal(sheetResult.data);
      await savePesananFirebase(sheetResult.data);
    } else if (fromFirebase.length > 0) {
      loadedPesanan = fromFirebase;
      setPesanan(fromFirebase);
      setSheetError(!sheetResult.success);
      saveLokal(fromFirebase);
    } else {
      loadedPesanan = loadLokal();
      setPesanan(loadedPesanan);
      setSheetError(!sheetResult.success);
    }

    // 3. Tambah buku dari Google Sheets HANYA jika ada kode buku yang belum ada di katalog activeKatalog
    const existing = new Set(activeKatalog.map(b => b.kode.toUpperCase()));
    let updatedKatalog = [...activeKatalog];
    let changed = false;

    loadedPesanan.forEach(p => {
      if (p.buku && typeof p.buku === 'object') {
        Object.keys(p.buku).forEach(k => {
          const cleanK = k.trim().toUpperCase();
          if (cleanK && !existing.has(cleanK)) {
            existing.add(cleanK);
            updatedKatalog.push({ kode: cleanK, label: k, harga: 0 });
            changed = true;
          }
        });
      }
    });

    if (changed) {
      setDaftarBuku(updatedKatalog);
      await saveKatalogBuku(updatedKatalog);
    }

    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);



  // ── Simpan pesanan (Tambah Baru / Edit) ─────────────────────────────
  const handleSimpan = async () => {
    if (!form.nik.trim() || !form.nama.trim()) {
      toast({ title: 'Isi NIK dan Nama terlebih dahulu', variant: 'destructive' });
      return;
    }
    if (!Object.values(form.buku).some(Boolean)) {
      toast({ title: 'Pilih minimal 1 buku', variant: 'destructive' });
      return;
    }
    setSaving(true);

    if (editingId) {
      // Update data pesanan yang sudah ada
      const updatedItem: PesananBuku = {
        ...form,
        id: editingId,
        jumlah: hitungJumlah(form.buku, daftarBuku),
        dicatatOleh: displayName || form.dicatatOleh || '',
      };

      const updatedList = pesanan.map(p => p.id === editingId ? { ...p, ...updatedItem } : p);
      setPesanan(updatedList);
      saveLokal(updatedList);
      await savePesananFirebase(updatedList);

      if (APPS_SCRIPT_URL) {
        const result = await postUpdatePesanan(updatedItem);
        if (!result.success) {
          toast({ 
            title: 'Tersimpan di Cloud Database Firebase', 
            description: 'Google Sheets perlu izin akses "Anyone" (CORS/403)' 
          });
        } else {
          toast({ title: 'Data berhasil disimpan' });
        }
      } else {
        toast({ title: 'Data berhasil disimpan' });
      }
    } else {
      // Tambah pesanan baru
      const newItem: PesananBuku = {
        ...form,
        id: 'P' + Date.now(),
        no: pesanan.length + 1,
        jumlah: hitungJumlah(form.buku, daftarBuku),
        dicatatOleh: displayName || '',
      };

      const updatedList = [...pesanan, newItem];
      setPesanan(updatedList);
      saveLokal(updatedList);
      await savePesananFirebase(updatedList);

      if (APPS_SCRIPT_URL) {
        const result = await postPesanan(newItem);
        if (!result.success) {
          toast({ 
            title: 'Tersimpan di Cloud Database Firebase', 
            description: 'Google Sheets perlu izin akses "Anyone" (CORS/403)' 
          });
        } else {
          if (result.id) newItem.id = result.id;
          toast({ title: 'Data berhasil disimpan' });
        }
      } else {
        toast({ title: 'Data berhasil disimpan' });
      }

      // ── Modal TETAP TERBUKA, reset form untuk input santri berikutnya ──
      setSavedCount(prev => prev + 1);
      const currentLembaga = form.lembaga; // pertahankan lembaga yang sama
      setForm({ ...emptyForm(), lembaga: currentLembaga });
      setSantriSearchQuery('');
      setSaving(false);
      return; // jangan lanjut ke setModalOpen(false) di bawah
    }

    // Mode edit: tutup modal setelah selesai
    setForm(emptyForm());
    setEditingId(null);
    setModalOpen(false);
    setSaving(false);
  };


  // ── Hapus pesanan ─────────────────────────────────────────────────────────
  const handleHapus = async (id: string) => {
    const lanjut = await confirm({
      title: 'Hapus pesanan ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!lanjut) return;
    
    // Selalu hapus dari state lokal, localStorage, dan Firebase RTDB
    const updated = pesanan.filter(p => p.id !== id).map((p, i) => ({ ...p, no: i + 1 }));
    setPesanan(updated);
    saveLokal(updated);
    await savePesananFirebase(updated);

    let sheetOk = true;
    if (APPS_SCRIPT_URL) {
      sheetOk = await postHapus(id);
    }

    if (APPS_SCRIPT_URL && !sheetOk) {
      toast({ title: '✅ Pesanan dihapus dari Database', description: 'Google Sheets offline / perlu konfigurasi akses.' });
    } else {
      toast({ title: '✅ Pesanan berhasil dihapus' });
    }
  };


  // ── Update status ─────────────────────────────────────────────────────────
  const handleStatus = async (id: string, status: string) => {
    const updated = pesanan.map(p => p.id === id ? { ...p, status } : p);
    setPesanan(updated);
    saveLokal(updated);
    await savePesananFirebase(updated);

    if (APPS_SCRIPT_URL) {
      await postUpdateStatus(id, status); // fire and forget
    }
  };

  // ── Export PDF ────────────────────────────────────────────────────────────
  const exportPDF = (lembagaFilter?: string) => {
    const data = filtered.filter(p => !lembagaFilter || p.lembaga === lembagaFilter);
    const doc = new jsPDF({ orientation: 'landscape', format: 'a4' });

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text('DAFTAR PEMESANAN BUKU DINIYAH', doc.internal.pageSize.width / 2, 14, { align: 'center' });
    doc.setFontSize(11);
    doc.text(`UNTUK BUKU ${lembagaFilter || 'SEMUA LEMBAGA'}`, doc.internal.pageSize.width / 2, 21, { align: 'center' });

    const head = [['No', 'NIK', 'Nama', 'Kelas', ...daftarBuku.map(b => b.label), 'Jumlah']];
    const body = data.map((p, i) => [
      i + 1, p.nik, p.nama, p.kelas,
      ...daftarBuku.map(b => p.buku[b.kode] ? formatRp(b.harga) : '-'),
      formatRp(p.jumlah)
    ]);

    // Baris total
    const total = data.reduce((s, p) => s + p.jumlah, 0);
    const totalRow = ['', '', '', 'Total', ...daftarBuku.map(() => ''), formatRp(total)];

    autoTable(doc, {
      head,
      body: [...body, totalRow],
      startY: 28,
      styles: { fontSize: 7, cellPadding: 1.5 },
      headStyles: { fillColor: [30, 80, 160], textColor: 255, fontStyle: 'bold', halign: 'center' },
      columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 18 }, 2: { cellWidth: 28 }, 3: { cellWidth: 14 } },
      didParseCell: (data) => {
        if (data.row.index === body.length) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [240, 240, 240];
        }
      }
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    doc.setFontSize(10);
    doc.text(`Pangkalpinang, ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, 20, finalY);
    doc.text('Wali Kelas,', 20, finalY + 8);

    doc.save(`Pemesanan_Buku_${lembagaFilter || 'Semua'}_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // ── Export Excel ──────────────────────────────────────────────────────────
  const exportExcel = (lembagaFilter?: string) => {
    const data = filtered.filter(p => !lembagaFilter || p.lembaga === lembagaFilter);
    if (data.length === 0) {
      toast({ title: 'Tidak ada data untuk di-export', variant: 'destructive' });
      return;
    }

    const headers = ['No', 'NIK', 'Nama Santri', 'Kelas', 'Lembaga', 'Tanggal Pesan', 'Status', ...daftarBuku.map(b => b.label), 'Total Jumlah (Rp)'];

    const rows = data.map((p, i) => [
      i + 1,
      p.nik || '-',
      p.nama,
      p.kelas,
      p.lembaga,
      p.tanggal,
      p.status,
      ...daftarBuku.map(b => p.buku[b.kode] ? b.harga : 0),
      p.jumlah
    ]);

    const totalRupiah = data.reduce((s, p) => s + p.jumlah, 0);
    const totalRow = [
      'TOTAL',
      '',
      '',
      '',
      '',
      '',
      '',
      ...daftarBuku.map(b => data.filter(p => p.buku[b.kode]).reduce((s) => s + b.harga, 0)),
      totalRupiah
    ];

    const wsData = [
      [`REKAP PEMESANAN BUKU DINIYAH - ${lembagaFilter || 'SEMUA LEMBAGA'}`],
      [`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}`],
      [],
      headers,
      ...rows,
      [],
      totalRow
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws['!cols'] = [
      { wch: 6 },
      { wch: 18 },
      { wch: 25 },
      { wch: 10 },
      { wch: 10 },
      { wch: 14 },
      { wch: 15 },
      ...daftarBuku.map(() => ({ wch: 18 })),
      { wch: 20 }
    ];


    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Pemesanan ${lembagaFilter || 'Semua'}`);

    const filename = `Rekap_Pemesanan_Buku_${lembagaFilter || 'Semua'}_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, filename);

    toast({ title: '✅ Export Excel Berhasil', description: filename });
  };


  // ── Filter data ────────────────────────────────────────────────────────────
  const filtered = pesanan.filter(p => {
    const q = search.toLowerCase();
    const matchSearch = !q || p.nama.toLowerCase().includes(q) || p.nik.includes(q) || p.kelas.toLowerCase().includes(q);
    const matchLembaga = !filterLembaga || p.lembaga === filterLembaga;
    const matchStatus  = !filterStatus  || p.status  === filterStatus;
    return matchSearch && matchLembaga && matchStatus;
  });

  const totalFiltered = filtered.reduce((s, p) => s + p.jumlah, 0);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto space-y-5">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="text-emerald-600" size={26} />
            Pemesanan Buku Diniyah
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center flex-wrap gap-2">
            <span>Daftar pemesanan buku santri per lembaga</span>
            {sheetError ? (
              <span className="inline-flex items-center gap-1 text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full font-semibold text-[11px] border border-amber-200 dark:border-amber-800" title="Apps Script mengembalikan 403/CORS. Buka Apps Script > Deploy > Pastikan 'Who has access: Anyone'">
                ⚠ Google Sheets offline (403/CORS) • Cloud Database Firebase Aktif
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full font-semibold text-[11px] border border-emerald-200 dark:border-emerald-800">
                ✅ Terhubung ke Google Sheets & Firebase
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={loadData} className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 rounded-xl text-xs font-bold transition">
            <RefreshCw size={14} /> Refresh
          </button>
          {isAdmin && (
            <>
              <button onClick={() => { setEditingBukuKode(null); setBukuForm({ kode: '', label: '', harga: 0 }); setKatalogModalOpen(true); }} className="flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-sm">
                <BookOpen size={14} /> Kelola Katalog ({daftarBuku.length})
              </button>
              <button onClick={() => exportExcel()} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold transition shadow-sm">
                <FileSpreadsheet size={14} /> Export Excel
              </button>
              <button onClick={() => exportPDF()} className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition shadow-sm">
                <Download size={14} /> Export PDF
              </button>
              <button onClick={handleOpenTambah} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20 transition">
                <Plus size={14} /> Tambah Pesanan
              </button>
            </>
          )}
        </div>
      </div>

      {/* Statistik per lembaga */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {LEMBAGA_OPTIONS.map(lem => {
          const count = pesanan.filter(p => p.lembaga === lem).length;
          const total = pesanan.filter(p => p.lembaga === lem).reduce((s, p) => s + p.jumlah, 0);
          return (
            <div key={lem} className="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 shadow-sm">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{lem}</div>
              <div className="text-2xl font-black text-slate-800 dark:text-slate-100 mt-1">{count} <span className="text-sm font-semibold text-slate-400">santri</span></div>
              <div className="text-xs font-bold text-emerald-600 mt-0.5">{formatRp(total)}</div>
              {isAdmin && count > 0 && (
                <div className="flex items-center gap-2 mt-2">
                  <button onClick={() => exportExcel(lem)} className="text-[10px] font-bold text-emerald-600 hover:underline flex items-center gap-0.5">
                    <FileSpreadsheet size={10} /> Excel
                  </button>
                  <span className="text-slate-300 text-[10px]">•</span>
                  <button onClick={() => exportPDF(lem)} className="text-[10px] font-bold text-blue-600 hover:underline flex items-center gap-0.5">
                    <Printer size={10} /> PDF
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Filter & Search */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-200 dark:border-slate-700 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Cari nama / NIK / kelas..."
            className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
        </div>
        <select value={filterLembaga} onChange={e => setFilterLembaga(e.target.value)}
          className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none font-semibold">
          <option value="">Semua Lembaga</option>
          {LEMBAGA_OPTIONS.map(l => <option key={l}>{l}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none font-semibold">
          <option value="">Semua Status</option>
          {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
        </select>
        {(search || filterLembaga || filterStatus) && (
          <button onClick={() => { setSearch(''); setFilterLembaga(''); setFilterStatus(''); }}
            className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 rounded-xl transition">
            <X size={14} />
          </button>
        )}
        <span className="ml-auto text-xs font-bold text-slate-500">{filtered.length} data • Total: <span className="text-emerald-600">{formatRp(totalFiltered)}</span></span>
      </div>

      {/* Tabel */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw size={32} className="mx-auto mb-2 animate-spin text-emerald-500" />
            <p className="text-sm font-semibold">Memuat data...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <BookOpen size={40} className="mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-bold text-slate-500">Belum ada data pesanan.</p>
            {isAdmin && <button onClick={handleOpenTambah} className="mt-3 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold">+ Tambah Pesanan</button>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="px-3 py-3 font-bold text-slate-500 uppercase text-[10px] tracking-widest w-8">No</th>
                  <th className="px-3 py-3 font-bold text-slate-500 uppercase text-[10px] tracking-widest">NIK</th>
                  <th className="px-3 py-3 font-bold text-slate-500 uppercase text-[10px] tracking-widest">Nama</th>
                  <th className="px-3 py-3 font-bold text-slate-500 uppercase text-[10px] tracking-widest">Kelas</th>
                  {daftarBuku.map(b => (
                    <th key={b.kode} className="px-2 py-3 font-bold text-slate-500 uppercase text-[9px] tracking-widest text-center whitespace-nowrap">{b.label}</th>
                  ))}
                  <th className="px-3 py-3 font-bold text-emerald-600 uppercase text-[10px] tracking-widest text-right whitespace-nowrap">Jumlah</th>
                  <th className="px-3 py-3 font-bold text-slate-500 uppercase text-[10px] tracking-widest text-center">Status</th>
                  {isAdmin && <th className="px-3 py-3 font-bold text-slate-500 uppercase text-[10px] tracking-widest text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {filtered.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/30 transition">
                    <td className="px-3 py-2.5 text-slate-400 font-mono">{idx + 1}</td>
                    <td className="px-3 py-2.5 font-mono text-slate-600 dark:text-slate-300">{p.nik || '-'}</td>
                    <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">{p.nama}</td>
                    <td className="px-3 py-2.5 text-slate-500 whitespace-nowrap">{p.kelas} <span className="text-[10px] bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded-full font-bold ml-1">{p.lembaga}</span></td>
                    {daftarBuku.map(b => (
                      <td key={b.kode} className="px-2 py-2.5 text-center">
                        {p.buku[b.kode]
                          ? <span className="text-emerald-600 font-bold text-[10px]">{formatRp(b.harga)}</span>
                          : <span className="text-slate-300">—</span>}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">{formatRp(p.jumlah)}</td>
                    <td className="px-3 py-2.5 text-center">
                      {isAdmin ? (
                        <select value={p.status} onChange={e => handleStatus(p.id, e.target.value)}
                          className={`text-[10px] font-bold px-2 py-1 rounded-full border outline-none cursor-pointer ${
                            p.status === 'Sudah Diterima' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            p.status === 'Sudah Bayar'    ? 'bg-blue-50 text-blue-700 border-blue-200' :
                            'bg-amber-50 text-amber-700 border-amber-200'}`}>
                          {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
                        </select>
                      ) : (
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-full border ${
                          p.status === 'Sudah Diterima' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          p.status === 'Sudah Bayar'    ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          'bg-amber-50 text-amber-700 border-amber-200'}`}>
                          {p.status}
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => handleOpenEdit(p)} title="Edit Pesanan" className="p-1.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition">
                            <Edit size={14} />
                          </button>
                          <button onClick={() => handleHapus(p.id)} title="Hapus Pesanan" className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 rounded-lg transition">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
              {/* Baris Total */}
              <tfoot className="bg-slate-50 dark:bg-slate-900 border-t-2 border-slate-200 dark:border-slate-700">
                <tr>
                  <td colSpan={4} className="px-3 py-3 font-black text-slate-700 dark:text-slate-200 text-xs uppercase tracking-widest">Total ({filtered.length} santri)</td>
                  {daftarBuku.map(b => {
                    const subtotal = filtered.filter(p => p.buku[b.kode]).reduce((s) => s + b.harga, 0);
                    return <td key={b.kode} className="px-2 py-3 text-center text-[10px] font-bold text-slate-600 dark:text-slate-300">{subtotal > 0 ? formatRp(subtotal) : ''}</td>;
                  })}
                  <td className="px-3 py-3 text-right font-black text-emerald-700 dark:text-emerald-400 text-sm">{formatRp(totalFiltered)}</td>
                  <td colSpan={isAdmin ? 2 : 1} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* ── Modal Tambah/Edit Pesanan ────────────────────────────────────────────── */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[90vh] flex flex-col">
            {/* Header modal */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between shrink-0">
              <h3 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                {editingId ? (
                  <>
                    <Edit size={18} className="text-amber-500" /> Edit Pesanan Buku
                  </>
                ) : (
                  <>
                    <Plus size={18} className="text-emerald-600" /> Tambah Pesanan Buku
                  </>
                )}
              </h3>
              <button onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition"><X size={16} /></button>
            </div>

            {/* Banner sukses — tampil setelah ada yang disimpan */}
            {!editingId && savedCount > 0 && (
              <div className="mx-6 mt-4 flex items-center gap-3 px-4 py-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 rounded-2xl shrink-0">
                <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={18} className="text-emerald-600" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-black text-emerald-800 dark:text-emerald-300">
                    {savedCount} santri berhasil disimpan dalam sesi ini
                  </p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                    Silakan lanjut input santri berikutnya ↓
                  </p>
                </div>
                <span className="text-2xl font-black text-emerald-500 shrink-0">{savedCount}</span>
              </div>
            )}
            <div className="px-6 py-5 overflow-y-auto flex-1 space-y-4">
              {/* Quick Select Santri dari Database Central */}
              <div className="bg-emerald-50/80 dark:bg-emerald-950/40 p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800 space-y-1.5 shadow-sm">
                <label className="text-[11px] font-black text-emerald-800 dark:text-emerald-300 uppercase tracking-wider flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Search size={13} className="text-emerald-600" />
                    Pilih dari Database Santri (Autofill)
                  </span>
                  <span className="text-[10px] font-normal text-emerald-600 dark:text-emerald-400">
                    {santriMaster.length} santri terhubung
                  </span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={santriSearchQuery}
                    onChange={e => {
                      setSantriSearchQuery(e.target.value);
                      setShowSantriDropdown(true);
                    }}
                    onFocus={() => setShowSantriDropdown(true)}
                    placeholder="Ketik nama santri, NIK, atau kelas untuk autofill..."
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                  />
                  {showSantriDropdown && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-50 max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700/50">
                      {filteredSantriSuggestions.length > 0 ? (
                        filteredSantriSuggestions.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => handleSelectSantri(s)}
                            className="w-full text-left px-3 py-2.5 hover:bg-emerald-50/80 dark:hover:bg-slate-700 transition flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{s.nama}</div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                NIK/NIS: {s.nik || s.nis || '-'} • Kelas {s.kelas || '-'} ({mapLembagaFromStudent(s.tingkat)})
                              </div>
                            </div>
                            <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-lg font-bold shadow-xs">Pilih</span>
                          </button>
                        ))
                      ) : (
                        <div className="p-3 text-center text-xs text-slate-400 font-medium">Santri tidak ditemukan</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Identitas santri */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-1">NIK</label>
                  <input value={form.nik} onChange={e => setForm({...form, nik: e.target.value})} placeholder="NIK santri..."
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Nama Santri *</label>
                  <input value={form.nama} onChange={e => setForm({...form, nama: e.target.value})} placeholder="Nama lengkap..."
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Kelas</label>
                  <input value={form.kelas} onChange={e => setForm({...form, kelas: e.target.value})} placeholder="Contoh: 7A, 8B..."
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Lembaga *</label>
                  <select value={form.lembaga} onChange={e => setForm({...form, lembaga: e.target.value})}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 font-semibold">
                    {LEMBAGA_OPTIONS.map(l => <option key={l}>{l}</option>)}
                  </select>
                </div>
              </div>

              {/* Pilihan buku */}
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-2">Pilih Buku yang Dipesan *</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {daftarBuku.map(b => (
                    <label key={b.kode} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition ${
                      form.buku[b.kode]
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-emerald-300'}`}>
                      <input type="checkbox" checked={!!form.buku[b.kode]}
                        onChange={e => setForm({...form, buku: {...form.buku, [b.kode]: e.target.checked}})}
                        className="w-4 h-4 accent-emerald-600 shrink-0" />
                      <div className="flex-1">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">{b.label}</div>
                        <div className="text-[11px] text-emerald-600 font-bold">{formatRp(b.harga)}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Ringkasan harga */}
              {Object.values(form.buku).some(Boolean) && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {Object.values(form.buku).filter(Boolean).length} buku dipilih
                  </span>
                  <span className="text-lg font-black text-emerald-700 dark:text-emerald-300">
                    {formatRp(hitungJumlah(form.buku, daftarBuku))}
                  </span>
                </div>
              )}

              {/* Tanggal & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Tanggal Pesan</label>
                  <input type="date" value={form.tanggal} onChange={e => setForm({...form, tanggal: e.target.value})}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Status</label>
                  <select value={form.status} onChange={e => setForm({...form, status: e.target.value})}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 font-semibold">
                    {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Footer modal */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between shrink-0">
              <button
                onClick={() => { setModalOpen(false); setSavedCount(0); }}
                className="px-5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                {savedCount > 0 ? `Selesai (${savedCount} disimpan)` : 'Batal'}
              </button>
              <button onClick={handleSimpan} disabled={saving}
                className="px-6 py-2.5 text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-md shadow-emerald-500/20 transition disabled:opacity-50 flex items-center gap-2 active:scale-95">
                {saving
                  ? <><RefreshCw size={14} className="animate-spin" /> Menyimpan...</>
                  : <><CheckCircle2 size={14} /> {editingId ? 'Simpan Perubahan' : 'Simpan & Lanjut'}</>
                }
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal Kelola Katalog Buku ─────────────────────────────────────────── */}
      {katalogModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-xl max-h-[90vh] flex flex-col">
            {/* Header modal */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between shrink-0">
              <h3 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <BookOpen size={18} className="text-amber-600" /> Kelola Katalog Buku Diniyah
              </h3>
              <button onClick={() => setKatalogModalOpen(false)} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition"><X size={16} /></button>
            </div>

            {/* Body modal */}
            <div className="px-6 py-5 overflow-y-auto flex-1 space-y-5">
              {/* Form Tambah/Edit Buku */}
              <div className="bg-amber-50/70 dark:bg-amber-950/30 p-4 rounded-2xl border border-amber-200 dark:border-amber-800/60 space-y-3 shadow-xs">
                <h4 className="text-xs font-black text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                  {editingBukuKode ? `Edit Buku (${editingBukuKode})` : '+ Tambah Buku Baru ke Katalog'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Kode *</label>
                    <input
                      value={bukuForm.kode}
                      onChange={e => setBukuForm({ ...bukuForm, kode: e.target.value })}
                      placeholder="Misal: TAJWID"
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg font-mono uppercase outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Nama / Judul Buku *</label>
                    <input
                      value={bukuForm.label}
                      onChange={e => setBukuForm({ ...bukuForm, label: e.target.value })}
                      placeholder="Misal: Panduan Tajwid"
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Harga (Rp) *</label>
                    <input
                      type="number"
                      value={bukuForm.harga || ''}
                      onChange={e => setBukuForm({ ...bukuForm, harga: Number(e.target.value) })}
                      placeholder="35000"
                      className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  {editingBukuKode && (
                    <button
                      onClick={() => { setEditingBukuKode(null); setBukuForm({ kode: '', label: '', harga: 0 }); }}
                      className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                    >
                      Batal Edit
                    </button>
                  )}
                  <button
                    onClick={handleSimpanBukuKatalog}
                    className="px-4 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-lg shadow-sm transition flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={13} />
                    {editingBukuKode ? 'Update Buku' : 'Tambah ke Katalog'}
                  </button>
                </div>
              </div>

              {/* Daftar Buku di Katalog */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest">
                    Daftar Katalog Buku ({daftarBuku.length} Judul)
                  </span>
                  <button
                    onClick={handleResetKatalogDefault}
                    className="text-[10px] font-bold text-slate-400 hover:text-rose-500 underline transition"
                  >
                    Reset Bawaan Standar
                  </button>
                </div>
                <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                      <tr>
                        <th className="px-3 py-2 w-16">Kode</th>
                        <th className="px-3 py-2">Nama / Judul Buku</th>
                        <th className="px-3 py-2 text-right">Harga (Rp)</th>
                        <th className="px-3 py-2 text-right w-20">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 font-medium">
                      {daftarBuku.map(b => (
                        <tr key={b.kode} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition">
                          <td className="px-3 py-2 font-mono font-bold text-amber-700 dark:text-amber-400">{b.kode}</td>
                          <td className="px-3 py-2 text-slate-800 dark:text-slate-200 font-bold">{b.label}</td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-600 font-bold">{formatRp(b.harga)}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => handleEditBukuKatalog(b)}
                                title="Edit Buku"
                                className="p-1 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded transition"
                              >
                                <Edit size={13} />
                              </button>
                              <button
                                onClick={() => handleHapusBukuKatalog(b.kode)}
                                title="Hapus Buku"
                                className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 rounded transition"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Footer modal */}
            <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-700 flex justify-end shrink-0">
              <button
                onClick={() => setKatalogModalOpen(false)}
                className="px-5 py-2 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-xs transition"
              >
                Selesai & Tutup
              </button>
            </div>
          </div>
        </div>
      )}


    </div>
  );
};

export default PemesananBukuPage;
