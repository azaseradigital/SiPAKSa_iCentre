/**
 * MutabaahLughahPage.tsx
 * Pemantauan harian pembiasaan bahasa Arab & ibadah santri di asrama.
 *
 * Hasil pemindahan modul Mutaba'ah Yaumiyyah SiPAKSA Arabiyyah. Datanya hidup
 * di D1 (`arabiyyah_mutabaah`) lewat /api/arabiyyah/mutabaah — tidak ada lagi
 * Firestore/Realtime DB. Satu santri satu baris per tanggal (unique di server),
 * jadi menyimpan ulang = memperbarui catatan yang sudah ada.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CalendarDays, Loader2, Save, Trash2, Users } from 'lucide-react';
import {
  arabiyyahMutabaahApi,
  EMPTY_MUTABAAH_LUGHAH,
  MUTABAAH_LUGHAH_FLAGS,
  type MutabaahLughahEntry,
  type MutabaahLughahFlags,
} from '@/services/sipaksaApi';
import type { CachedStudent } from '@/services/globalStudentCache';
import { bisaMenulisArabiyyah } from '@/lib/arabiyyahAccess';
import { useAuth } from '@/contexts/AuthContext';
import SantriCari from '@/components/arabiyyah/SantriCari';
import { dateKeyLokal } from '@/utils/monicaShared';

/** Kunci hari lokal — `toISOString()` memakai UTC dan bisa mundur sehari. */
const hariIni = () => dateKeyLokal();

export default function MutabaahLughahPage() {
  const auth = useAuth();
  const bolehTulis = bisaMenulisArabiyyah(auth);

  const [tanggal, setTanggal] = useState(hariIni());
  const [santri, setSantri] = useState<CachedStudent | null>(null);
  const [flags, setFlags] = useState<MutabaahLughahFlags>({ ...EMPTY_MUTABAAH_LUGHAH });
  const [catatan, setCatatan] = useState('');
  const [hijriyah, setHijriyah] = useState('');
  const [idEntri, setIdEntri] = useState<string | null>(null);

  const [harian, setHarian] = useState<MutabaahLughahEntry[]>([]);
  const [memuat, setMemuat] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);

  const muatHarian = useCallback(async (tgl: string) => {
    setMemuat(true);
    try {
      setHarian(await arabiyyahMutabaahApi.list({ tanggal: tgl, limit: 500 }));
    } catch (err: any) {
      setHarian([]);
      toast.error(err?.message || 'Gagal memuat catatan mutaba\'ah hari ini.');
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => { muatHarian(tanggal); }, [tanggal, muatHarian]);

  // Saat santri & tanggal berubah, ambil catatan yang sudah ada untuk prefill.
  useEffect(() => {
    if (!santri) {
      setIdEntri(null);
      setFlags({ ...EMPTY_MUTABAAH_LUGHAH });
      setCatatan('');
      return;
    }
    let abaikan = false;
    arabiyyahMutabaahApi.list({ tanggal, santri_id: santri.id })
      .then(rows => {
        if (abaikan) return;
        const ada = rows[0];
        setIdEntri(ada?.id ?? null);
        setFlags(ada ? { ...EMPTY_MUTABAAH_LUGHAH, ...ada.data } : { ...EMPTY_MUTABAAH_LUGHAH });
        setCatatan(ada?.catatan || '');
        setHijriyah(ada?.hijriyah || '');
      })
      .catch(() => {
        if (abaikan) return;
        setIdEntri(null);
        setFlags({ ...EMPTY_MUTABAAH_LUGHAH });
      });
    return () => { abaikan = true; };
  }, [santri, tanggal]);

  const totalTerpenuhi = useMemo(
    () => MUTABAAH_LUGHAH_FLAGS.filter(f => flags[f.key]).length,
    [flags]
  );

  const simpan = async () => {
    if (!santri) {
      toast.error('Pilih santri terlebih dahulu.');
      return;
    }
    setMenyimpan(true);
    try {
      const hasil = await arabiyyahMutabaahApi.save({
        santriId: santri.id,
        santriNis: santri.nis || undefined,
        santriName: santri.nama,
        tanggal,
        hijriyah: hijriyah || undefined,
        asrama: santri.dormitory || undefined,
        kelas: santri.kelas || undefined,
        data: flags,
        catatan: catatan || undefined,
        pencatatNama: auth.displayName || undefined,
      });
      toast.success(`Mutaba'ah ${santri.nama} tersimpan.`);
      setIdEntri(hasil.id);
      muatHarian(tanggal);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan catatan.');
    } finally {
      setMenyimpan(false);
    }
  };

  const hapus = async (entry: MutabaahLughahEntry) => {
    try {
      await arabiyyahMutabaahApi.remove(entry.id);
      toast.success(`Catatan ${entry.santriName || 'santri'} dihapus.`);
      if (santri && entry.santriId === santri.id) {
        setIdEntri(null);
        setFlags({ ...EMPTY_MUTABAAH_LUGHAH });
      }
      muatHarian(tanggal);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus catatan.');
    }
  };

  const ringkasan = useMemo(() => {
    const total = harian.length;
    const rata = total
      ? (harian.reduce((acc, e) => acc + MUTABAAH_LUGHAH_FLAGS.filter(f => e.data?.[f.key]).length, 0) / total)
      : 0;
    const sempurna = harian.filter(e => MUTABAAH_LUGHAH_FLAGS.every(f => e.data?.[f.key])).length;
    return { total, rata, sempurna };
  }, [harian]);

  return (
    <div className="pb-16">
      <div className="relative overflow-hidden bg-emerald-700 px-6 pb-20 pt-12">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -right-24 -top-16 h-64 w-64 rounded-full bg-white blur-3xl" />
          <div className="absolute -bottom-12 -left-8 h-48 w-48 rounded-full bg-white blur-2xl" />
        </div>
        <div className="relative z-10">
          <p dir="rtl" className="text-2xl font-bold text-emerald-100" style={{ fontFamily: "'Traditional Arabic','Amiri','Scheherazade New',serif" }}>
            مُتَابَعَةُ اللُّغَةِ
          </p>
          <h1 className="mt-1 text-3xl font-black text-white">Mutaba'ah Lughah</h1>
          <p className="mt-1 text-sm font-medium tracking-wide text-emerald-100">
            Pemantauan harian shalat berjamaah, atribut, dan pembiasaan bahasa Arab
          </p>
        </div>
      </div>

      <div className="relative z-20 -mt-10 px-6">
        {/* Ringkasan */}
        <div className="mb-5 grid grid-cols-3 gap-3">
          {[
            { label: 'Tercatat', nilai: ringkasan.total },
            { label: 'Rata-rata poin', nilai: ringkasan.rata.toFixed(1) },
            { label: 'Sempurna 10', nilai: ringkasan.sempurna },
          ].map(s => (
            <div key={s.label} className="rounded-3xl border border-emerald-50 bg-white p-4 text-center shadow-sm">
              <p className="text-2xl font-black text-emerald-700">{s.nilai}</p>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Form input */}
        <section className="mb-6 rounded-[32px] border border-emerald-50 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="tgl-mutabaah" className="mb-1 block text-[10px] font-black uppercase tracking-widest text-emerald-600">
                Tanggal
              </label>
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 px-3 py-2">
                <CalendarDays size={15} className="text-emerald-500" />
                <input
                  id="tgl-mutabaah"
                  type="date"
                  value={tanggal}
                  onChange={e => setTanggal(e.target.value || hariIni())}
                  className="bg-transparent text-sm font-bold text-slate-800 outline-none"
                />
              </div>
            </div>
            <div className="min-w-[240px] flex-1">
              <span className="mb-1 block text-[10px] font-black uppercase tracking-widest text-emerald-600">Santri</span>
              <SantriCari value={santri} onChange={setSantri} disabled={!bolehTulis} />
            </div>
          </div>

          {santri ? (
            <>
              <div className="mb-4 grid gap-2 sm:grid-cols-2">
                {MUTABAAH_LUGHAH_FLAGS.map(f => {
                  const aktif = flags[f.key];
                  return (
                    <button
                      key={f.key}
                      type="button"
                      disabled={!bolehTulis}
                      onClick={() => setFlags(prev => ({ ...prev, [f.key]: !prev[f.key] }))}
                      className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-colors disabled:opacity-60 ${
                        aktif ? 'border-emerald-300 bg-emerald-50' : 'border-slate-100 bg-slate-50/60 hover:border-emerald-100'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-bold text-slate-800">{f.label}</span>
                        <span dir="rtl" className="mt-0.5 block text-xs font-semibold text-emerald-700">{f.labelAr}</span>
                      </span>
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[10px] font-black ${
                        aktif ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 text-transparent'
                      }`}>
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={hijriyah}
                  onChange={e => setHijriyah(e.target.value)}
                  placeholder="Tanggal Hijriyah (opsional)"
                  className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium outline-none focus:border-emerald-400"
                />
                <input
                  value={catatan}
                  onChange={e => setCatatan(e.target.value)}
                  placeholder="Catatan musyrif"
                  className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium outline-none focus:border-emerald-400"
                />
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-emerald-50 px-4 py-2 text-xs font-black uppercase tracking-widest text-emerald-700">
                  {totalTerpenuhi} / {MUTABAAH_LUGHAH_FLAGS.length} terpenuhi
                </span>
                {bolehTulis && (
                  <button
                    type="button"
                    onClick={simpan}
                    disabled={menyimpan}
                    className="inline-flex items-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3 text-xs font-black uppercase tracking-wider text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {menyimpan ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                    {idEntri ? 'Perbarui Catatan' : 'Simpan Catatan'}
                  </button>
                )}
                {!bolehTulis && (
                  <p className="text-xs font-semibold text-slate-400">
                    Hanya guru, musyrif, atau admin yang dapat mencatat mutaba'ah.
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="rounded-2xl border border-dashed border-emerald-100 bg-emerald-50/30 p-6 text-center text-sm font-bold text-slate-400">
              <Users size={16} className="mr-1 inline" /> Pilih santri untuk melihat atau mencatat pembiasaan hari ini.
            </p>
          )}
        </section>

        {/* Daftar hari ini */}
        <section>
          <h2 className="mb-3 text-lg font-extrabold text-slate-800">Catatan {tanggal}</h2>
          {memuat ? (
            <div className="grid gap-3">
              {[1, 2, 3].map(i => <div key={i} className="h-20 animate-pulse rounded-3xl bg-white" />)}
            </div>
          ) : harian.length === 0 ? (
            <p className="rounded-[32px] border border-dashed border-emerald-100 bg-white p-8 text-center text-sm font-bold text-slate-400">
              Belum ada catatan pada tanggal ini.
            </p>
          ) : (
            <div className="grid gap-3">
              {harian.map(e => {
                const skor = MUTABAAH_LUGHAH_FLAGS.filter(f => e.data?.[f.key]).length;
                return (
                  <div
                    key={e.id}
                    className="flex cursor-pointer items-center justify-between gap-4 rounded-3xl border border-emerald-50 bg-white p-4 shadow-sm hover:shadow-md"
                    onClick={() => {
                      const cocok = santri && santri.id === e.santriId;
                      if (!cocok) {
                        toast('Gunakan pencarian santri untuk memuat catatan yang sama.');
                      }
                      setIdEntri(e.id);
                    }}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-slate-900">{e.santriName || e.santriId}</p>
                      <p className="truncate text-xs font-semibold text-slate-500">
                        {e.kelas || '-'}{e.asrama ? ` · ${e.asrama}` : ''}
                        {e.pencatatNama ? ` · dicatat: ${e.pencatatNama}` : ''}
                      </p>
                      {e.catatan && <p className="mt-1 truncate text-xs font-medium italic text-slate-400">{e.catatan}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-black ${
                        skor >= 8 ? 'bg-emerald-50 text-emerald-700' : skor >= 5 ? 'bg-amber-50 text-amber-600' : 'bg-red-50 text-red-500'
                      }`}>
                        {skor}/10
                      </span>
                      {bolehTulis && (
                        <button
                          type="button"
                          onClick={ev => { ev.stopPropagation(); hapus(e); }}
                          className="rounded-full p-2 text-slate-300 hover:bg-red-50 hover:text-red-500"
                          aria-label="Hapus catatan"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
