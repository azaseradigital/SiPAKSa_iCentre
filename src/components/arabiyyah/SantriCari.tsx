/**
 * SantriCari.tsx
 * Kotak pencarian santri untuk modul Arabiyyah (mutaba'ah lughah & setoran).
 *
 * Memakai `getStudents()` dari globalStudentCache — sumber yang sama dengan 48+
 * halaman lain (D1 lebih dulu, cache 10 menit) jadi tidak ada jalur data baru.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search, UserRound, X } from 'lucide-react';
import { getStudents, type CachedStudent } from '@/services/globalStudentCache';

interface Props {
  value: CachedStudent | null;
  onChange: (santri: CachedStudent | null) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Batasi jumlah hasil yang tampil agar daftar tetap ringan. */
  maxHasil?: number;
}

export default function SantriCari({
  value,
  onChange,
  placeholder = 'Ketik nama, NIS, atau kelas santri…',
  disabled = false,
  maxHasil = 12,
}: Props) {
  const [semua, setSemua] = useState<CachedStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let jalan = true;
    getStudents()
      .then(list => { if (jalan) setSemua(list); })
      .catch(err => { if (jalan) setError(err?.message || 'Gagal memuat data santri'); })
      .finally(() => { if (jalan) setLoading(false); });
    return () => { jalan = false; };
  }, []);

  useEffect(() => {
    const tutup = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', tutup);
    return () => document.removeEventListener('mousedown', tutup);
  }, []);

  const hasil = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return semua
      .filter(s => {
        const kelas = `${s.kelas || ''} ${s.tingkat || ''}`.toLowerCase();
        return (
          s.nama?.toLowerCase().includes(q) ||
          String(s.nis || '').toLowerCase().includes(q) ||
          String(s.id_santri || '').toLowerCase().includes(q) ||
          kelas.includes(q) ||
          s.dormitory?.toLowerCase().includes(q)
        );
      })
      .slice(0, maxHasil);
  }, [query, semua, maxHasil]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-black text-slate-900">{value.nama}</p>
          <p className="truncate text-xs font-semibold text-slate-500">
            {value.nis ? `NIS ${value.nis} · ` : ''}{value.kelas || '-'}
            {value.dormitory ? ` · ${value.dormitory}` : ''} · poin {value.points ?? 0}
          </p>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => { onChange(null); setQuery(''); }}
          className="shrink-0 rounded-full p-2 text-slate-400 hover:bg-white hover:text-red-500 disabled:opacity-40"
          aria-label="Ganti santri"
        >
          <X size={16} />
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="relative">
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 focus-within:border-emerald-400">
        {loading
          ? <Loader2 size={16} className="animate-spin text-emerald-500" />
          : <Search size={16} className="text-emerald-500" />}
        <input
          value={query}
          disabled={disabled}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={loading ? 'Memuat data santri…' : placeholder}
          className="w-full bg-transparent text-sm font-semibold text-slate-800 outline-none placeholder:font-medium placeholder:text-slate-400 disabled:opacity-50"
        />
      </div>

      {error && (
        <p className="mt-2 text-xs font-semibold text-red-500">{error}</p>
      )}

      {open && !loading && hasil.length > 0 && (
        <div className="absolute z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-2xl border border-emerald-50 bg-white p-1 shadow-xl">
          {hasil.map(s => (
            <button
              key={s.id}
              type="button"
              onClick={() => { onChange(s); setOpen(false); setQuery(''); }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-emerald-50"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <UserRound size={15} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-slate-800">{s.nama}</span>
                <span className="block truncate text-xs font-medium text-slate-500">
                  {s.nis ? `NIS ${s.nis} · ` : ''}{s.kelas || '-'}{s.dormitory ? ` · ${s.dormitory}` : ''}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      {open && !loading && !error && query.trim().length > 1 && hasil.length === 0 && (
        <p className="mt-2 text-xs font-semibold text-slate-400">Santri tidak ditemukan.</p>
      )}
    </div>
  );
}
