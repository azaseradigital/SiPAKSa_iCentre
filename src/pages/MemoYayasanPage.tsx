/**
 * MemoYayasanPage.tsx — /memo-yayasan
 *
 * Inbox BACA-SAJA untuk Pengurus Yayasan: hanya menampilkan memo internal yang
 * sudah ditandai "Kirim Yayasan" (status = 'sent_to_foundation') oleh Kepala
 * Sekolah / Super Admin di halaman Surat Memo Internal (/memos).
 *
 * Tidak ada tombol buat / ubah / hapus / kirim di sini. Sumber kebenaran hak
 * akses: src/lib/memoAccess.ts
 *
 * Kop surat tiap memo diambil dari memo itu sendiri (lembaga pembuat memo), lihat
 * src/config/memoLetterhead.ts. Untuk pembaca yang bukan Yayasan/Admin (mis.
 * Kepala Sekolah yang membuka inbox ini), daftar dibatasi memo lembaganya saja
 * lewat src/lib/memoScope.ts.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Inbox,
  Loader2,
  Search,
  Download,
  FileText,
  ShieldAlert,
  RefreshCw,
  CalendarDays,
  UserRound,
  Eye,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getMemos } from '@/services/giatLaporFirebaseService';
import { downloadMemoPdf } from '@/services/memoPdfService';
import { resolveMemoLetterhead, getMemoInstitutionCode } from '@/config/memoLetterhead';
import { getMemoScope, filterMemosByScope } from '@/lib/memoScope';
import { getMemoInboxAccess, MEMO_INBOX_LABEL } from '@/lib/memoAccess';
import { MemoData } from '@/types/memo';

const formatDate = (value?: string): string => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

const formatDateTime = (value?: string): string => {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
};

/**
 * Blok tanda tangan + stempel.
 *
 * Kanvas 240×112 px dibagi dua zona: stempel di KIRI (100×100, rata bawah),
 * tanda tangan di KANAN (136×64, sedikit naik dari dasar). Kedua gambar
 * `object-contain` + `mix-blend-multiply`, jadi pada ±2 px area pertemuannya
 * tinta menyatu seperti surat asli — bukan saling menutupi (putih pada gambar
 * ikut "hilang" karena dikalikan dengan latar putih).
 * Bila hanya salah satu yang ada, gambar itu ditempatkan di tengah.
 */
const SignatureBlock: React.FC<{
  roleLabel: string;
  name?: string;
  signatureUrl?: string;
  stampUrl?: string;
}> = ({ roleLabel, name, signatureUrl, stampUrl }) => {
  const hasBoth = Boolean(signatureUrl && stampUrl);
  return (
    <div className="w-[240px] max-w-full text-center">
      <div className="text-[11px] font-bold text-slate-500 mb-1">{roleLabel}</div>

      <div className="relative min-h-[30mm] h-[120px] w-full bg-white flex items-center justify-center">
        {stampUrl && (
          <img
            src={stampUrl}
            alt="stempel"
            style={{ width: '30mm', height: '30mm' }}
            className={
              hasBoth
                ? 'pointer-events-none absolute bottom-1 left-1 z-10 object-contain mix-blend-multiply'
                : 'pointer-events-none absolute bottom-1 left-1/2 z-10 -translate-x-1/2 object-contain mix-blend-multiply'
            }
          />
        )}
        {signatureUrl && (
          <img
            src={signatureUrl}
            alt="tanda tangan"
            style={{ height: '22mm', maxWidth: '42mm' }}
            className={
              hasBoth
                ? 'absolute bottom-4 right-1 z-20 object-contain mix-blend-multiply'
                : 'absolute bottom-4 left-1/2 z-20 -translate-x-1/2 object-contain mix-blend-multiply'
            }
          />
        )}
        {!stampUrl && !signatureUrl && (
          <div className="absolute inset-0 flex items-center justify-center text-[10px] text-slate-300">
            belum ditandatangani
          </div>
        )}
      </div>

      <div className="text-sm font-black text-slate-800 underline decoration-slate-400 underline-offset-4 pt-1">
        {name || '………………………'}
      </div>
    </div>
  );
};

const MemoYayasanPage: React.FC = () => {
  const {
    role, position, roles, positions,
    institution: authInstitution, assignedLembaga,
    loading: authLoading,
  } = useAuth();
  const access = useMemo(
    () => getMemoInboxAccess({ role, position, roles, positions }),
    [role, position, roles, positions]
  );
  // Yayasan/admin penerima melihat semua lembaga; Kepsek lain hanya lembaganya.
  const scope = useMemo(
    () => getMemoScope({ role, position, roles, positions, institution: authInstitution, assignedLembaga }),
    [role, position, roles, positions, authInstitution, assignedLembaga]
  );

  const [memos, setMemos] = useState<MemoData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await getMemos();
      const sent = (list || [])
        .filter(m => m.status === 'sent_to_foundation')
        .sort((a, b) => String(b.sent_to_foundation_at || b.date || '').localeCompare(
          String(a.sent_to_foundation_at || a.date || '')
        ));
      setMemos(sent);
      setSelectedId(prev => (prev && sent.some(m => m.id === prev) ? prev : sent[0]?.id ?? null));
    } catch (err: any) {
      console.error('[MemoYayasan] gagal memuat memo:', err);
      setLoadError(err?.message || 'Tidak dapat memuat daftar memo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (access.allowed) loadData();
    else setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [access.allowed]);

  const visible = useMemo(() => filterMemosByScope(memos, scope), [memos, scope]);

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return visible;
    return visible.filter(m =>
      (m.memo_number || '').toLowerCase().includes(term) ||
      (m.subject || '').toLowerCase().includes(term) ||
      (m.from || '').toLowerCase().includes(term) ||
      (m.to || '').toLowerCase().includes(term) ||
      (m.document_title || '').toLowerCase().includes(term)
    );
  }, [visible, search]);

  const selected = useMemo(
    () => visible.find(m => m.id === selectedId) || visible[0] || null,
    [visible, selectedId]
  );

  /** Kop mengikuti lembaga pembuat memo (+ suntingan yang tersimpan di memo). */
  const selectedKop = useMemo(
    () => (selected ? resolveMemoLetterhead(selected) : null),
    [selected]
  );

  const [isDownloading, setIsDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  /** Unduh memo terpilih sebagai berkas PDF sungguhan (bukan dialog print). */
  const handleDownloadPdf = async () => {
    if (!selected || isDownloading) return;
    setIsDownloading(true);
    setPdfError(null);
    try {
      await downloadMemoPdf(selected);
    } catch (err: any) {
      console.error('[MemoYayasan] gagal membuat PDF:', err);
      setPdfError(err?.message || 'Tidak dapat membuat PDF. Coba muat ulang lalu unduh lagi.');
    } finally {
      setIsDownloading(false);
    }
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

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-5 py-4 sm:py-6">
      {/* Gaya cetak: hanya dokumen memo yang ikut tercetak */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .memo-print-area, .memo-print-area * { visibility: visible !important; }
          .memo-print-area { position: absolute !important; left: 0; top: 0; width: 100%; padding: 24px !important; background: #fff !important; }
          .no-print { display: none !important; }
        }
        /* Tinta stempel/tanda tangan harus tetap tercetak penuh (Chrome & Safari). */
        .memo-print-area, .memo-print-area * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
      `}</style>

      {/* Header */}
      <div className="no-print flex items-start justify-between gap-3 flex-wrap mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
            <Inbox className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-extrabold text-slate-800 dark:text-slate-50 tracking-tight">
                {MEMO_INBOX_LABEL}
              </h1>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full border bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                <Eye className="w-2.5 h-2.5" /> Baca-saja
              </span>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
              Memo yang dikirim Panitia/Kepala Sekolah kepada Yayasan · tiap memo memakai kop lembaga pengirimnya · {scope.label}
            </p>
          </div>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Muat ulang</span>
        </button>
      </div>

      {access.isRecipientOnly && (
        <div className="no-print mb-4 flex items-center gap-2 rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/30 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          {access.roleHint}
        </div>
      )}

      {loadError && (
        <div className="no-print mb-4 rounded-xl border border-rose-200 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
        {/* Daftar memo */}
        <div className="no-print bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-3">
          <div className="relative mb-3">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nomor / perihal…"
              className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-slate-400 text-xs font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" /> Memuat memo…
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10">
              <FileText className="w-9 h-9 mx-auto mb-2 text-slate-200" />
              <p className="text-xs font-bold text-slate-500">
                {visible.length === 0 ? 'Belum ada memo yang dikirim ke Yayasan' : 'Tidak cocok dengan pencarian'}
              </p>
              {visible.length === 0 && (
                <p className="text-[11px] text-slate-400 mt-1">
                  {scope.resolved && !scope.unrestricted
                    ? scope.label
                    : 'Memo akan muncul di sini setelah Kepala Sekolah menekan tombol "Kirim Yayasan".'}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2 max-h-[62vh] overflow-y-auto pr-1">
              {filtered.map(m => {
                const isActive = m.id === selectedId;
                return (
                  <button
                    key={m.id}
                    onClick={() => setSelectedId(m.id)}
                    className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
                      isActive
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-slate-400 mb-0.5 truncate">
                      {m.memo_number || 'Tanpa nomor'}
                    </div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2">
                      {m.subject || 'Tanpa Perihal'}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-1.5">
                      <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 font-bold">
                        {getMemoInstitutionCode(m)}
                      </span>
                      <CalendarDays className="w-3 h-3" />
                      {formatDate(m.date)}
                      {m.show_from_to !== false && (
                        <span className="truncate">· {m.from || '-'}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Isi memo — "kertas" selalu terang agar stempel/tanda tangan terbaca */}
        <div className="bg-white rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {!selected ? (
            <div className="flex flex-col items-center justify-center min-h-[320px] text-slate-400 p-6">
              <Inbox className="w-10 h-10 mb-2 text-slate-200" />
              <p className="text-sm font-semibold">Pilih memo untuk membaca isinya</p>
            </div>
          ) : (
            <>
              <div className="no-print flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-700 flex-wrap">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                  Dikirim {formatDateTime(selected.sent_to_foundation_at)}
                </div>
                <div className="flex items-center gap-2">
                  {pdfError && <span className="text-[10px] font-semibold text-rose-600">{pdfError}</span>}
                  <button
                    onClick={handleDownloadPdf}
                    disabled={isDownloading}
                    title="Mengunduh memo ini sebagai berkas PDF ke perangkat Anda"
                    className="flex items-center gap-1.5 h-8 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors disabled:opacity-60"
                  >
                    {isDownloading
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Download className="w-3.5 h-3.5" />}
                    {isDownloading ? 'Menyiapkan PDF…' : 'Unduh PDF'}
                  </button>
                </div>
              </div>

              {/* Dokumen */}
              <article className="memo-print-area bg-white p-5 sm:p-7 text-slate-800">
                {/* KOP SURAT lembaga pembuat memo — identik dengan kop pada PDF */}
                <header className="text-center pb-3 mb-1">
                  <div className="flex items-start justify-center gap-4 sm:gap-6">
                    {selected.logo_left_url ? (
                      <img src={selected.logo_left_url} alt="logo kiri" className="h-14 sm:h-[68px] w-auto shrink-0 object-contain" />
                    ) : <span className="h-14 sm:h-[68px] w-14 shrink-0" />}

                    <div className="flex-1 min-w-0 pt-0.5">
                      <p className="text-[11px] sm:text-[12px] font-black uppercase tracking-[0.18em] leading-tight">
                        {selectedKop?.line1}
                      </p>
                      <p className="text-[15px] sm:text-[19px] font-black uppercase tracking-wide leading-tight">
                        {selectedKop?.line2}
                      </p>
                      <p className="text-[12px] sm:text-[14px] font-bold leading-tight">
                        {selectedKop?.line3}
                      </p>
                      <p className="text-[9px] sm:text-[10.5px] text-slate-600 leading-snug mt-1">
                        {selectedKop?.address}
                      </p>
                      <p className="text-[9px] sm:text-[10.5px] text-slate-600 leading-snug">
                        {selectedKop?.contact}
                      </p>
                    </div>

                    {selected.logo_right_url ? (
                      <img src={selected.logo_right_url} alt="logo kanan" className="h-14 sm:h-[68px] w-auto shrink-0 object-contain" />
                    ) : <span className="h-14 sm:h-[68px] w-14 shrink-0" />}
                  </div>
                </header>

                {/* Garis ganda kop */}
                <div className="border-t-[1.5px] border-slate-800 mb-[2px]"></div>
                <div className="border-t border-slate-800 mb-4"></div>

                <p className="text-center text-[11px] italic mb-1">{selectedKop?.bismillah}</p>
                <h2 className="text-center text-[15px] sm:text-base font-black uppercase tracking-[0.18em] underline decoration-2 underline-offset-4 mb-5">
                  {selected.document_title || selectedKop?.titleFallback}
                </h2>

                <div className="text-[11px] font-mono text-slate-500 mb-4">
                  Nomor: {selected.memo_number || '-'}
                </div>

                {selected.show_from_to !== false && (
                  <dl className="grid grid-cols-[70px_1fr] gap-y-1 text-xs mb-5">
                    <dt className="font-bold text-slate-500">Dari</dt>
                    <dd className="text-slate-800">{selected.from || '-'}</dd>
                    <dt className="font-bold text-slate-500">Kepada</dt>
                    <dd className="text-slate-800">{selected.to || '-'}</dd>
                    <dt className="font-bold text-slate-500">Tanggal</dt>
                    <dd className="text-slate-800">{formatDate(selected.date)}</dd>
                  </dl>
                )}

                <h3 className="text-sm font-black uppercase tracking-wide mb-3">
                  Perihal: {selected.subject || 'Tanpa Perihal'}
                </h3>

                {selected.opening && (
                  <p className="text-xs leading-relaxed whitespace-pre-wrap mb-3">{selected.opening}</p>
                )}

                <div className="text-xs leading-relaxed whitespace-pre-wrap mb-5">
                  {selected.description || '(tidak ada isi memo)'}
                </div>

                {(selected.tables || []).map((tbl, i) => (
                  <div key={tbl.id || i} className="mb-5">
                    {tbl.title && (
                      <div className="text-[11px] font-black uppercase text-slate-500 mb-1">
                        {tbl.title}
                      </div>
                    )}
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-[11px]">
                        <thead className="bg-slate-50">
                          <tr>
                            {tbl.headers.map((h, j) => (
                              <th key={j} className="text-left px-2.5 py-1.5 font-bold border-b border-slate-200">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {tbl.rows.map((row, r) => (
                            <tr key={r} className="border-b border-slate-100 last:border-0">
                              {tbl.headers.map((_, c) => (
                                <td key={c} className="px-2.5 py-1.5 align-top whitespace-pre-wrap">
                                  {row[c] ?? ''}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}

                <footer className="mt-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-6">
                  {selected.show_mudir && (
                    <SignatureBlock
                      roleLabel="Mudir"
                      name={selected.mudir_name || selected.signatory_name}
                      signatureUrl={selected.mudir_signature_url}
                      stampUrl={selected.mudir_stamp_url}
                    />
                  )}
                  <div className={selected.show_mudir ? 'ml-auto' : 'mx-auto'}>
                    <SignatureBlock
                      roleLabel={selected.signatory_role || 'Penandatangan'}
                      name={selected.signatory_name}
                      signatureUrl={selected.signature_url}
                      stampUrl={selected.stamp_url}
                    />
                  </div>
                </footer>
              </article>
            </>
          )}
        </div>
      </div>

      <p className="no-print mt-4 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
        <UserRound className="w-3 h-3" />
        Halaman ini hanya membaca memo berstatus "Terkirim ke Yayasan". Untuk membuat atau mengirim memo, gunakan menu Surat Memo Internal (Kepala Sekolah / Super Admin).
      </p>
    </div>
  );
};

export default MemoYayasanPage;
