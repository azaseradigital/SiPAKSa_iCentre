/**
 * SuratYayasanPage.tsx — /surat-yayasan
 *
 * Arsip surat resmi. Halaman yang sama dipakai dua pihak, bedanya hanya hak:
 *
 *  - Pengurus Yayasan / Kepala Sekolah → kotak masuk BACA-SAJA. Worker sudah
 *    menyaring daftar sehingga hanya surat berstatus 'sent_to_foundation' yang
 *    datang, dan berkas surat draf menolak permintaan unduhnya (403).
 *  - Admin / Super Admin / TU (panitia) → melihat semua surat, mengirim ke
 *    Yayasan, mengunggah versi yang sudah ditandatangani + distempel,
 *    memilih versi aktif, dan menghapus.
 *
 * Sumber kebenaran hak akses: src/lib/suratAccess.ts (dij duplicated & ditegakkan
 * di Worker: cloudflare-worker/src/routes/surat-access.ts).
 *
 * Berkas PDF diunduh lewat fetch ber-token lalu Object URL — kunci penyimpanan
 * (R2 / Cloudinary) tidak pernah sampai ke browser.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  Archive,
  BadgeCheck,
  Building2,
  ChevronDown,
  Download,
  Eye,
  FileArchive,
  FileCheck2,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Square,
  SquareCheck,
  Trash2,
  Undo2,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { getSuratInboxAccess, SURAT_INBOX_ROUTE } from '@/lib/suratAccess';
import {
  detailSurat,
  hapusSurat,
  kirimSuratKeYayasan,
  listSurat,
  pratinjauSurat,
  simpanBlobKePerangkat,
  SUMBER_LABEL,
  STATUS_LABEL,
  tambahVersiSurat,
  ubahSurat,
  unduhSuratBlob,
  type Surat,
  type SuratStatus,
  type SuratVersiInfo,
} from '@/services/suratService';

const JENIS_LABEL: Record<string, string> = {
  spmb_surat_keterangan: 'Surat Keterangan SPMB',
};

const jenisLabel = (jenis: string): string => JENIS_LABEL[jenis] || jenis.replace(/_/g, ' ');

/** Urutan tampilan filter lembaga; nilai di luar daftar tetap muncul di belakang. */
const URUT_LEMBAGA = ['TK', 'SDITA', 'SMPITA', 'SMAITA', 'MTA'];

/**
 * Ikon status memakai pola "ikon = keadaan", bukan "ikon = aksi":
 * Eye = sedang tampil di kotak masuk, FileText = masih draf.
 */
const StatusChip: React.FC<{ status: SuratStatus; punyaTtd: boolean }> = ({ status, punyaTtd }) => (
  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
    status === 'sent_to_foundation'
      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
  }`}>
    {status === 'sent_to_foundation' ? <Eye className="w-2.5 h-2.5" /> : <FileText className="w-2.5 h-2.5" />}
    {STATUS_LABEL[status]}
    {punyaTtd && (
      <span className="inline-flex items-center gap-0.5 ml-0.5 text-[9px] font-black text-indigo-600 dark:text-indigo-300">
        <BadgeCheck className="w-2.5 h-2.5" /> TTD
      </span>
    )}
  </span>
);

const formatUkuranBerkas = (bytes: number): string => {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
};

const formatWaktu = (iso?: string): string => {
  if (!iso) return '-';
  const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/**
 * Batas aman ZIP di browser: tiap PDF bisa mencapai 8 MB dan rakitan terjadi di
 * memori tab, jadi seluruh berkas disimpan dulu sebelum satu berkas .zip ditulis.
 */
const MAX_ZIP = 30;

/** Bagian nama berkas yang aman dipakai sebagai path di dalam arsip. */
const slugBerkas = (teks: string, maks = 60): string =>
  (teks || '')
    .trim()
    .replace(/[?*:<>|"'`\\]/g, ' ')
    .replace(/[^\w.-]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maks)
    .replace(/_+$/, '') || 'surat';

/** Tanggal lokal (bukan UTC) — surat sore hari jangan terkemas sebagai berkas pagi. */
const tanggalLokal = (): string => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const SuratYayasanPage: React.FC = () => {
  const { role, position, roles, positions, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();

  const access = useMemo(
    () => getSuratInboxAccess({ role, position, roles, positions }),
    [role, position, roles, positions]
  );

  const [suratList, setSuratList] = useState<Surat[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SuratStatus>('all');
  const [lembagaFilter, setLembagaFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Surat | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [terpilih, setTerpilih] = useState<Set<string>>(new Set());
  const [zipProses, setZipProses] = useState<{ current: number; total: number; label: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const muatDaftar = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await listSurat();
      setSuratList(list);
      setSelectedId(prev => (prev && list.some(s => s.id === prev) ? prev : list[0]?.id ?? null));
      // surat yang hilang dari daftar tidak boleh tertinggal sebagai centang
      setTerpilih(prev => {
        if (prev.size === 0) return prev;
        const ada = new Set(list.map(s => s.id));
        const sisa = [...prev].filter(id => ada.has(id));
        return sisa.length === prev.size ? prev : new Set(sisa);
      });
    } catch (err: any) {
      console.error('[SuratYayasan] gagal memuat daftar:', err);
      setLoadError(err?.message || 'Tidak dapat memuat daftar surat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!access.allowed) { setLoading(false); return; }
    muatDaftar();
  }, [access.allowed, muatDaftar]);

  useEffect(() => {
    if (!selectedId) { setDetail(null); return; }
    let batal = false;
    setDetailLoading(true);
    detailSurat(selectedId)
      .then(s => { if (!batal) setDetail(s); })
      .catch(err => {
        if (batal) return;
        console.error('[SuratYayasan] gagal memuat detail:', err);
        setDetail(null);
        toast({ variant: 'destructive', title: 'Surat tidak dapat dibuka', description: err?.message || String(err) });
      })
      .finally(() => { if (!batal) setDetailLoading(false); });
    return () => { batal = true; };
  }, [selectedId, toast]);

  /** Pilihan lembaga diambil dari arsip yang benar-benar ada, bukan daftar statis. */
  const opsiLembaga = useMemo(() => {
    const ada = Array.from(new Set(
      suratList.map(s => (s.lembaga || '').trim()).filter(Boolean)
    ));
    const dikenal = URUT_LEMBAGA.filter(l => ada.includes(l));
    const lain = ada.filter(l => !URUT_LEMBAGA.includes(l)).sort();
    return [...dikenal, ...lain];
  }, [suratList]);

  // Lembaga bisa lenyap dari arsip (suratnya dihapus) — kembali ke "Semua"
  // daripada menampilkan daftar kosong yang tampak seperti gangguan.
  useEffect(() => {
    if (lembagaFilter !== 'all' && !opsiLembaga.includes(lembagaFilter)) setLembagaFilter('all');
  }, [opsiLembaga, lembagaFilter]);

  const daftarTampil = useMemo(() => {
    const term = search.toLowerCase().trim();
    return suratList
      .filter(s => (statusFilter === 'all' ? true : s.status === statusFilter))
      .filter(s => (lembagaFilter === 'all' ? true : (s.lembaga || '').trim() === lembagaFilter))
      .filter(s => !term
        || (s.judul || '').toLowerCase().includes(term)
        || (s.nomorSurat || '').toLowerCase().includes(term)
        || (s.kepada || '').toLowerCase().includes(term)
        || (s.lembaga || '').toLowerCase().includes(term)
      );
  }, [suratList, search, statusFilter, lembagaFilter]);

  /** Centang "Pilih semua" diukur dari surat yang sedang tampil, bukan seluruh arsip. */
  const semuaTerpilih = useMemo(
    () => daftarTampil.length > 0 && daftarTampil.every(s => terpilih.has(s.id)),
    [daftarTampil, terpilih]
  );

  const pilihLebihBanyak = terpilih.size > MAX_ZIP;

  /** Setelah aksi, versi aktif & status bisa berubah — segarkan dua-duanya. */
  const segarkan = useCallback(async (id: string) => {
    const [list, satu] = await Promise.all([listSurat(), detailSurat(id).catch(() => null)]);
    setSuratList(list);
    setTerpilih(prev => {
      if (prev.size === 0) return prev;
      const ada = new Set(list.map(s => s.id));
      const sisa = [...prev].filter(x => ada.has(x));
      return sisa.length === prev.size ? prev : new Set(sisa);
    });
    if (satu) setDetail(satu);
  }, []);

  const jalankan = useCallback(async (label: string, fn: () => Promise<unknown>) => {
    if (!selectedId) return;
    setBusy(label);
    try {
      await fn();
      await segarkan(selectedId);
    } catch (err: any) {
      console.error(`[SuratYayasan] ${label} gagal:`, err);
      toast({ variant: 'destructive', title: 'Gagal', description: err?.message || String(err) });
    } finally {
      setBusy(null);
    }
  }, [selectedId, segarkan, toast]);

  const handleKirim = () => jalankan('kirim', () => kirimSuratKeYayasan(selectedId as string));

  const handleTarik = () => jalankan('tarik', () => ubahSurat(selectedId as string, { status: 'draft' }));

  const handleJadikanAktif = (versi: number) =>
    jalankan(`aktif-v${versi}`, () => ubahSurat(selectedId as string, { versi_aktif: versi }));

  const handleUnduh = async (versi?: number) => {
    if (!selectedId) return;
    const target = versi ?? detail?.versiAktif ?? suratList.find(s => s.id === selectedId)?.versiAktif ?? 0;
    setBusy(`unduh-v${target}`);
    try {
      const blob = await unduhSuratBlob(selectedId, target);
      const nama = detail?.versi?.find(v => v.versi === target)?.filename
        || `${(detail?.nomorSurat || 'surat').replace(/[^\w.\-]/g, '-')}-v${target}.pdf`;
      simpanBlobKePerangkat(blob, nama);
    } catch (err: any) {
      console.error('[SuratYayasan] unduh gagal:', err);
      toast({ variant: 'destructive', title: 'Berkas tidak dapat diunduh', description: err?.message || String(err) });
    } finally {
      setBusy(null);
    }
  };

  const togglePilih = (id: string) => {
    setTerpilih(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  /** Pilih semua hanya berlaku atas surat yang sedang tampil (filter lembaga/status/cari ikut dihormati). */
  const togglePilihSemua = () => {
    setTerpilih(prev => {
      const terlihat = daftarTampil.map(s => s.id);
      const semuaSudah = terlihat.length > 0 && terlihat.every(id => prev.has(id));
      if (semuaSudah) {
        const next = new Set(prev);
        terlihat.forEach(id => next.delete(id));
        return next;
      }
      return new Set([...prev, ...terlihat]);
    });
  };

  /**
   * Unduh banyak surat jadi satu arsip .zip.
   *
   * Berkas dirakit di browser — Worker tetap satu-satunya yang membaca
   * penyimpanan, jadi kunci storage tidak pernah keluar dan peran tetap ditegakkan
   * per surat (surat draf ditolak 403 untuk peran baca-saja).
   */
  const handleUnduhZip = async () => {
    const sasaran = suratList.filter(s => terpilih.has(s.id));
    if (sasaran.length === 0) return;

    setBusy('unduh-zip');
    setZipProses({ current: 0, total: sasaran.length, label: '' });

    const zip = new JSZip();
    const namaTerpakai = new Set<string>();
    const gagal: string[] = [];
    let berhasil = 0;

    try {
      for (let i = 0; i < sasaran.length; i++) {
        const s = sasaran[i];
        const label = s.nomorSurat || s.judul;
        setZipProses({ current: i + 1, total: sasaran.length, label });
        try {
          const blob = await unduhSuratBlob(s.id, s.versiAktif);
          const folder = slugBerkas(s.lembaga || 'Umum', 24);
          let nama = `${slugBerkas(s.nomorSurat || 'tanpa-nomor', 40)}-${slugBerkas(s.judul, 50)}-v${s.versiAktif}.pdf`;
          let kunci = `${folder}/${nama}`.toLowerCase();
          let ulang = 2;
          while (namaTerpakai.has(kunci)) {
            nama = `${slugBerkas(s.nomorSurat || 'tanpa-nomor', 40)}-${slugBerkas(s.judul, 50)}-v${s.versiAktif}-${ulang}.pdf`;
            kunci = `${folder}/${nama}`.toLowerCase();
            ulang++;
          }
          namaTerpakai.add(kunci);
          zip.file(`${folder}/${nama}`, blob);
          berhasil++;
        } catch (err: any) {
          console.error(`[SuratYayasan] unduh zip gagal untuk ${label}:`, err);
          gagal.push(label);
        }
      }

      if (berhasil === 0) {
        toast({
          variant: 'destructive',
          title: 'Tidak ada berkas yang terunduh',
          description: gagal[0] || 'Semua surat gagal diambil dari server.',
        });
        return;
      }

      const isiZip = await zip.generateAsync({ type: 'blob' });
      simpanBlobKePerangkat(
        isiZip,
        `Surat_${access.canManage ? 'Arsip' : 'Yayasan'}_${tanggalLokal()}_${berhasil}surat.zip`
      );

      toast({
        title: `${berhasil} surat dikemas`,
        description: gagal.length > 0
          ? `${gagal.length} surat gagal: ${gagal.slice(0, 3).join(', ')}${gagal.length > 3 ? ', …' : ''}`
          : `Ukuran arsip ${formatUkuranBerkas(isiZip.size)}.`,
      });
    } catch (err: any) {
      console.error('[SuratYayasan] pembuatan zip gagal:', err);
      toast({ variant: 'destructive', title: 'Gagal membuat arsip ZIP', description: err?.message || String(err) });
    } finally {
      setBusy(null);
      setZipProses(null);
    }
  };

  const handlePratinjau = async (versi?: number) => {
    if (!selectedId) return;
    const target = versi ?? detail?.versiAktif ?? 0;
    setBusy(`pratinjau-v${target}`);
    try {
      const terbuka = await pratinjauSurat(selectedId, target);
      if (!terbuka) {
        toast({ title: 'Pratinjau diblokir browser', description: 'Izinkan pop-up untuk situs ini, atau gunakan tombol Unduh.' });
      }
    } catch (err: any) {
      console.error('[SuratYayasan] pratinjau gagal:', err);
      toast({ variant: 'destructive', title: 'Pratinjau gagal', description: err?.message || String(err) });
    } finally {
      setBusy(null);
    }
  };

  const handleUnggahTtd = async (file: File) => {
    if (!selectedId) return;
    setBusy('unggah-versi');
    try {
      await tambahVersiSurat(selectedId, file, { sumber: 'unggah_ttd', filename: file.name });
      await segarkan(selectedId);
      toast({
        title: 'Versi bertanda tangan tersimpan',
        description: 'Yayasan kini membuka berkas terbaru saat mengunduh surat ini.',
      });
    } catch (err: any) {
      console.error('[SuratYayasan] unggah versi gagal:', err);
      toast({ variant: 'destructive', title: 'Gagal mengunggah versi', description: err?.message || String(err) });
    } finally {
      setBusy(null);
    }
  };

  const handleHapus = async () => {
    if (!selectedId || !detail) return;
    const nama = detail.nomorSurat || detail.judul;
    const lanjut = await confirm({
      title: `Hapus surat "${nama}"?`,
      description: 'Beserta seluruh versinya dari arsip. Berkas PDF ikut terhapus dan tidak bisa dikembalikan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!lanjut) return;
    await jalankan('hapus', () => hapusSurat(selectedId));
    setSelectedId(null);
    setDetail(null);
  };

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm font-semibold">Memverifikasi hak akses…</span>
      </div>
    );
  }

  if (!access.allowed) {
    return (
      <div className="container mx-auto p-8 max-w-lg text-center my-16">
        <div className="rounded-3xl border border-rose-200 bg-rose-50/50 p-6">
          <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Akses Terbatas</h2>
          <p className="text-xs text-slate-600">{access.roleHint}</p>
        </div>
      </div>
    );
  }

  const versiAktif = detail?.versi?.find(v => v.aktif) || null;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-5 py-4 sm:py-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <Archive className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-extrabold text-slate-800 dark:text-slate-50 tracking-tight">{access.label}</h1>
              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                access.canManage
                  ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}>
                {access.canManage ? <BadgeCheck className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                {access.canManage ? 'Panitia · akses penuh' : 'Baca-saja'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5 max-w-2xl">
              {access.roleHint}
            </p>
          </div>
        </div>
        <button
          onClick={muatDaftar}
          disabled={loading}
          title="Mengambil ulang daftar surat dari server"
          className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Muat ulang</span>
        </button>
      </div>

      {loadError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-4">
        {/* Daftar surat */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-3">
          <div className="relative mb-2">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nomor / judul / penerima…"
              className="w-full h-11 sm:h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[16px] sm:text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {opsiLembaga.length > 0 && (
            <div className="relative mb-2">
              <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              {/* text-[16px] di mobile: di bawah itu Safari auto-zoom saat kontrol fokus
                  dan tidak pernah zoom balik. h-11 = target sentuh 44px. */}
              <select
                value={lembagaFilter}
                onChange={e => setLembagaFilter(e.target.value)}
                title="Menyaring surat menurut lembaga pembuatnya"
                aria-label="Saring menurut lembaga"
                className="w-full h-11 sm:h-9 pl-9 pr-9 appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[16px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer touch-manipulation truncate"
              >
                <option value="all" className="bg-white text-slate-800">Semua lembaga</option>
                {opsiLembaga.map(l => (
                  <option key={l} value={l} className="bg-white text-slate-800">{l}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 sm:w-3.5 sm:h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          )}

          {access.canManage && (
            <div className="flex items-center gap-1 mb-3">
              {([['all', 'Semua'], ['sent_to_foundation', 'Terkirim'], ['draft', 'Draf']] as const).map(([nilai, label]) => (
                <button
                  key={nilai}
                  onClick={() => setStatusFilter(nilai)}
                  className={`flex-1 h-7 rounded-lg text-[10px] font-bold border transition-colors ${
                    statusFilter === nilai
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {daftarTampil.length > 0 && (
            <div className="mb-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 px-2 py-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={togglePilihSemua}
                  disabled={busy !== null}
                  title={semuaTerpilih ? 'Mengosongkan centang surat yang sedang tampil' : 'Mencentang semua surat yang sedang tampil'}
                  className="flex items-center gap-1.5 h-8 px-2 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                >
                  {semuaTerpilih ? <SquareCheck className="w-4 h-4 text-indigo-600" /> : <Square className="w-4 h-4" />}
                  {semuaTerpilih ? 'Bersihkan' : 'Pilih semua'}
                </button>
                <button
                  onClick={handleUnduhZip}
                  disabled={terpilih.size === 0 || pilihLebihBanyak || busy !== null}
                  title={pilihLebihBanyak
                    ? `Satu arsip maksimal ${MAX_ZIP} surat — kurangi centangnya`
                    : 'Mengemas surat yang dicentang menjadi satu berkas ZIP'}
                  className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-50 disabled:cursor-not-allowed bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700"
                >
                  {busy === 'unduh-zip' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileArchive className="w-3.5 h-3.5" />}
                  Unduh ZIP{terpilih.size > 0 ? ` (${terpilih.size})` : ''}
                </button>
              </div>
              {pilihLebihBanyak && (
                <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 mt-1.5 px-1">
                  Maksimal {MAX_ZIP} surat per arsip — kurangi centangnya.
                </p>
              )}
              {zipProses && (
                <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5 px-1 truncate">
                  Mengambil berkas {zipProses.current}/{zipProses.total} — {zipProses.label}
                </p>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-slate-400 text-xs font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" /> Memuat surat…
            </div>
          ) : daftarTampil.length === 0 ? (
            <div className="text-center py-10">
              <FileText className="w-9 h-9 mx-auto mb-2 text-slate-200" />
              <p className="text-xs font-bold text-slate-500">
                {suratList.length === 0
                  ? (access.canManage ? 'Belum ada surat yang diarsipkan' : 'Belum ada surat untuk Yayasan')
                  : 'Tidak ada surat yang cocok dengan filter'}
              </p>
              {suratList.length === 0 && access.canManage && (
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Buat surat dari menu Manajemen SPMB — tombol <b>Surat</b> pada kartu peserta kini punya opsi
                  <b> Simpan &amp; Kirim ke Yayasan</b>.
                </p>
              )}
              {suratList.length === 0 && !access.canManage && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Surat akan muncul di sini setelah panitia menekan "Kirim ke Yayasan".
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2 max-h-[62vh] overflow-y-auto pr-1">
              {daftarTampil.map(s => {
                const aktif = s.id === selectedId;
                const dipilih = terpilih.has(s.id);
                return (
                  <div
                    key={s.id}
                    className={`flex items-start gap-2 p-3 rounded-xl border-2 transition-all ${
                      aktif
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300'
                    }`}
                  >
                    <button
                      onClick={() => togglePilih(s.id)}
                      disabled={busy !== null}
                      aria-label={dipilih ? `Batalkan pilihan surat ${s.nomorSurat || s.judul}` : `Pilih surat ${s.nomorSurat || s.judul}`}
                      title={dipilih ? 'Sudah dicentang — ikut terhitung saat Unduh ZIP' : 'Centang agar surat ini ikut terhitung saat Unduh ZIP'}
                      className="shrink-0 mt-0.5 leading-none disabled:opacity-50"
                    >
                      {dipilih
                        ? <SquareCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                        : <Square className="w-5 h-5 text-slate-500 dark:text-slate-400" />}
                    </button>
                    <button
                      onClick={() => setSelectedId(s.id)}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="text-[10px] font-mono text-slate-400 mb-0.5 truncate">
                        {s.nomorSurat || 'Tanpa nomor'}
                      </div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2">
                        {s.judul}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-slate-400 mt-1.5">
                        <StatusChip status={s.status} punyaTtd={s.punyaVersiTtd} />
                        {s.lembaga && (
                          <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 font-bold">
                            {s.lembaga}
                          </span>
                        )}
                        {s.jumlahVersi > 1 && (
                          <span className="text-slate-400">{s.jumlahVersi} versi</span>
                        )}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Detail */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {!selectedId ? (
            <div className="flex flex-col items-center justify-center min-h-[320px] text-slate-400 p-6">
              <Archive className="w-10 h-10 mb-2 text-slate-200" />
              <p className="text-sm font-semibold">Pilih surat untuk melihat riwayat versinya</p>
            </div>
          ) : detailLoading || !detail ? (
            <div className="flex items-center justify-center gap-2 min-h-[320px] text-slate-400 text-xs font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" /> Memuat surat…
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-slate-800 dark:text-slate-50 leading-snug">
                      {detail.judul}
                    </h2>
                    <p className="text-[11px] font-mono text-slate-500 mt-1">
                      Nomor: {detail.nomorSurat || '-'}
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap mt-2">
                      <StatusChip status={detail.status} punyaTtd={detail.punyaVersiTtd} />
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold">
                        {jenisLabel(detail.jenis)}
                      </span>
                      {detail.lembaga && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 font-bold">
                          {detail.lembaga}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Aksi level surat */}
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <button
                      onClick={() => handlePratinjau()}
                      disabled={busy !== null || detail.versiAktif < 1}
                      title="Membuka versi aktif surat ini di tab baru"
                      className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
                    >
                      {busy === `pratinjau-v${detail.versiAktif}`
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <Eye className="w-3.5 h-3.5" />}
                      Pratinjau
                    </button>
                    <button
                      onClick={() => handleUnduh()}
                      disabled={busy !== null || detail.versiAktif < 1}
                      title="Mengunduh PDF versi aktif surat ini ke perangkat Anda"
                      className="flex items-center gap-1.5 h-8 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60"
                    >
                      {busy === `unduh-v${detail.versiAktif}`
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <Download className="w-3.5 h-3.5" />}
                      Unduh
                    </button>

                    {access.canManage && (
                      <>
                        <button
                          onClick={() => fileRef.current?.click()}
                          disabled={busy !== null}
                          title="Mengunggah PDF yang sudah ditandatangani & distempel sebagai versi baru"
                          className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {busy === 'unggah-versi'
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <UploadCloud className="w-3.5 h-3.5" />}
                          Unggah versi TTD
                        </button>
                        {detail.status === 'draft' ? (
                          <button
                            onClick={handleKirim}
                            disabled={busy !== null || detail.versiAktif < 1}
                            title="Menampilkan surat ini di kotak masuk Pengurus Yayasan"
                            className="flex items-center gap-1.5 h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black disabled:opacity-50"
                          >
                            {busy === 'kirim'
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              : <Send className="w-3.5 h-3.5" />}
                            Kirim ke Yayasan
                          </button>
                        ) : (
                          <button
                            onClick={handleTarik}
                            disabled={busy !== null}
                            title="Menarik surat kembali menjadi draf panitia (Yayasan tidak lagi melihatnya)"
                            className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 disabled:opacity-50"
                          >
                            {busy === 'tarik'
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              : <Undo2 className="w-3.5 h-3.5" />}
                            Tarik jadi draf
                          </button>
                        )}
                        <button
                          onClick={handleHapus}
                          disabled={busy !== null}
                          title="Menghapus surat beserta seluruh versinya dari arsip"
                          className="flex items-center justify-center h-8 w-8 rounded-xl border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                        >
                          {busy === 'hapus'
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <dl className="grid grid-cols-[92px_1fr] gap-x-3 gap-y-1 text-[11px] mt-3">
                  <dt className="font-bold text-slate-400">Kepada</dt>
                  <dd className="text-slate-700 dark:text-slate-200">{detail.kepada || '-'}</dd>
                  <dt className="font-bold text-slate-400">Dibuat oleh</dt>
                  <dd className="text-slate-700 dark:text-slate-200">{detail.dibuatOlehNama || detail.dibuatOleh || '-'}</dd>
                  <dt className="font-bold text-slate-400">Dikirim</dt>
                  <dd className="text-slate-700 dark:text-slate-200">{formatWaktu(detail.dikirimKeYayasanAt)}</dd>
                  {detail.refId && (
                    <>
                      <dt className="font-bold text-slate-400">Rujukan</dt>
                      <dd className="text-slate-700 dark:text-slate-200 font-mono">{detail.refId}</dd>
                    </>
                  )}
                </dl>

                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (file.size > 8 * 1024 * 1024) {
                      toast({ variant: 'destructive', title: 'Berkas terlalu besar', description: 'Maksimal 8 MB. Gunakan hasil pindai dengan resolusi lebih rendah.' });
                      return;
                    }
                    handleUnggahTtd(file);
                  }}
                />
              </div>

              {/* Riwayat versi */}
              <div className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <FileCheck2 className="w-4 h-4 text-slate-400" />
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    Riwayat berkas ({detail.versi?.length ?? 0})
                  </h3>
                  <span className="text-[10px] text-slate-400">
                    Yayasan selalu membuka versi {detail.versiAktif}
                  </span>
                </div>

                {(detail.versi?.length ?? 0) === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    Surat ini belum punya berkas. Unduh PDF dari halaman SPMB lalu simpan ke arsip dengan opsi
                    "Simpan &amp; Kirim ke Yayasan".
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(detail.versi || []).map((v: SuratVersiInfo) => (
                      <div
                        key={v.id}
                        className={`flex items-center gap-2 flex-wrap p-2.5 rounded-xl border ${
                          v.aktif
                            ? 'border-indigo-300 dark:border-indigo-800/70 bg-indigo-50/60 dark:bg-indigo-950/20'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/30'
                        }`}
                      >
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                          v.sumber === 'unggah_ttd'
                            ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}>
                          v{v.versi}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                            {v.filename} · {formatUkuranBerkas(v.sizeBytes)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {SUMBER_LABEL[v.sumber]} · {formatWaktu(v.createdAt)}
                            {v.diunggahOlehNama ? ` · ${v.diunggahOlehNama}` : ''}
                          </div>
                        </div>
                        {v.aktif && (
                          <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                            VERSI AKTIF
                          </span>
                        )}
                        <button
                          onClick={() => handleUnduh(v.versi)}
                          disabled={busy !== null}
                          title={`Mengunduh versi ${v.versi} ke perangkat Anda`}
                          className="flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50"
                        >
                          {busy === `unduh-v${v.versi}`
                            ? <Loader2 className="w-3 h-3 animate-spin" />
                            : <Download className="w-3 h-3" />}
                        </button>
                        <button
                          onClick={() => handlePratinjau(v.versi)}
                          disabled={busy !== null}
                          title={`Membuka versi ${v.versi} di tab baru`}
                          className="flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50"
                        >
                          {busy === `pratinjau-v${v.versi}`
                            ? <Loader2 className="w-3 h-3 animate-spin" />
                            : <Eye className="w-3 h-3" />}
                        </button>
                        {access.canManage && !v.aktif && (
                          <button
                            onClick={() => handleJadikanAktif(v.versi)}
                            disabled={busy !== null}
                            title={`Menjadikan versi ${v.versi} sebagai berkas utama yang dibuka Yayasan`}
                            className="flex items-center gap-1 h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50"
                          >
                            {busy === `aktif-v${v.versi}`
                              ? <Loader2 className="w-3 h-3 animate-spin" />
                              : <BadgeCheck className="w-3 h-3" />}
                            Jadikan aktif
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {versiAktif && !access.canManage && (
                  <p className="mt-3 text-[10px] text-slate-400 leading-relaxed">
                    Berkas yang tampil di sini adalah versi bertanda tangan
                    {versiAktif.sumber === 'unggah_ttd' ? '' : ' (masih draf aplikasi, belum bertanda tangan)'}
                    — panitianya dapat menggantinya kapan saja.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-slate-400 text-center">
        <ShieldAlert className="w-3 h-3 shrink-0" />
        {access.canManage
          ? 'Surat dibuat dari Manajemen SPMB (tombol Surat pada kartu peserta). Halaman ini mengelola arsipnya.'
          : `Halaman ini hanya membaca surat berstatus "Terkirim ke Yayasan". Pembuatan & pengiriman surat dilakukan panitia di menu Manajemen SPMB dan ${SURAT_INBOX_ROUTE} dikhususkan untuk arsip.`}
      </p>
    </div>
  );
};

export default SuratYayasanPage;
