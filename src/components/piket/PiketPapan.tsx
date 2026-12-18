import React, { useEffect, useMemo, useState } from 'react';
import {
  usePiketScheduler, lokasiUntukScope, namaHariIni, HARI,
  type PiketJadwal, type PiketLokasi, type PiketShift, type PapanScope,
} from '@/hooks/usePiketScheduler';
import { useToast } from '@/hooks/use-toast';
import { CalendarDays, Clock, Search, Trash2, Undo2, Redo2, X, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Poster piket hanya memuat hari sekolah; Sabtu/Ahad ikut muncul bila ada jadwalnya. */
const HARI_PAPAN = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
const WAKTU_KEY = 'piket-papan-waktu';

/** Papan poster memakai dua waktu: pagi dan siang. Shift lain tetap bisa dipilih manual. */
function waktuDefault(shifts: PiketShift[]) {
  const urut = [...shifts].sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai));
  const utama = urut.filter(s => /^(pagi|siang)$/i.test(s.nama.trim()));
  return (utama.length >= 2 ? utama : urut.slice(0, 2)).map(s => s.id);
}

function rentang(s?: PiketShift) {
  return s ? `${s.jam_mulai} – ${s.jam_selesai}` : '';
}

/** Kolom warna lokasi menyimpan nama warna, bukan kode hex — dipetakan agar tampil. */
const PALET: Record<string, string> = {
  blue: '#2563eb', green: '#16a34a', orange: '#ea580c', purple: '#7c3aed', rose: '#e11d48',
  emerald: '#059669', amber: '#d97706', red: '#dc2626', sky: '#0284c7', slate: '#475569',
};

function warnaLokasi(w?: string) {
  const key = (w || '').toLowerCase().trim();
  return PALET[key] || key || '#0f766e';
}

export default function PiketPapan() {
  const {
    gurus, lokasis, shifts, jadwals, kesiapanHari, undo, redo, canUndo, canRedo,
    setPetugasHarian, hapusPetugasHarian, tambahPetugasHarian, hapusSatuPetugasHarian,
  } = usePiketScheduler();
  const { toast } = useToast();

  const [scope, setScope] = useState<PapanScope>('ikhwan');
  const [waktuIds, setWaktuIds] = useState<string[]>([]);
  const [target, setTarget] = useState<{ hari: string; lokasi: PiketLokasi } | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (shifts.length === 0) return;
    let tersimpan: unknown = [];
    try {
      tersimpan = JSON.parse(localStorage.getItem(WAKTU_KEY) || '[]');
    } catch {
      tersimpan = [];
    }
    const valid = Array.isArray(tersimpan)
      ? tersimpan.filter((id) => typeof id === 'string' && shifts.some(s => s.id === id))
      : [];
    setWaktuIds(valid.length ? valid : waktuDefault(shifts));
  }, [shifts]);

  const gantiWaktu = (id: string, aktif: boolean) => {
    const berikutnya = aktif ? [...waktuIds, id] : waktuIds.filter(x => x !== id);
    if (berikutnya.length === 0) {
      toast({ title: 'Pilih minimal satu waktu', variant: 'destructive' });
      return;
    }
    setWaktuIds(berikutnya);
    localStorage.setItem(WAKTU_KEY, JSON.stringify(berikutnya));
  };

  const waktu = useMemo(
    () => shifts.filter(s => waktuIds.includes(s.id)).sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai)),
    [shifts, waktuIds]
  );
  const lokasiPapan = useMemo(() => lokasis.filter(l => lokasiUntukScope(l, scope)), [lokasis, scope]);
  const guruPapan = useMemo(
    () => gurus.filter(g => g.aktif && g.gender === (scope === 'ikhwan' ? 'L' : 'P')),
    [gurus, scope]
  );
  const guruById = useMemo(() => new Map(gurus.map(g => [g.id, g])), [gurus]);

  const rows = useMemo(() => {
    const m = new Map<string, PiketJadwal[]>();
    for (const j of jadwals) {
      if (j.status === 'aktif') {
        const key = `${j.hari}|${j.lokasi_id}|${j.shift_id}`;
        const list = m.get(key) || [];
        list.push(j);
        m.set(key, list);
      }
    }
    return m;
  }, [jadwals]);

  /** Hari yang seluruh penugasannya ditandai libur tidak ditampilkan di papan. */
  const hariCalon = useMemo(
    () => [...HARI_PAPAN, ...HARI.slice(5).filter(h => jadwals.some(j => j.hari === h))],
    [jadwals]
  );
  const hariTampil = useMemo(
    () => hariCalon.filter(h => !kesiapanHari[h]?.libur),
    [hariCalon, kesiapanHari]
  );
  const hariLibur = hariCalon.filter(h => kesiapanHari[h]?.libur);

  /** Jumlah hari yang sudah dipegang seorang guru pada papan scope ini. */
  const bebanPapan = useMemo(() => {
    const m: Record<string, Set<string>> = {};
    for (const j of jadwals) {
      if (j.status !== 'aktif' || !waktuIds.includes(j.shift_id)) continue;
      if (!lokasiPapan.some(l => l.id === j.lokasi_id)) continue;
      (m[j.guru_id] = m[j.guru_id] || new Set()).add(j.hari);
    }
    return m;
  }, [jadwals, waktuIds, lokasiPapan]);

  const petugas = (hari: string, lokasiId: string, shiftId: string): PiketJadwal[] =>
    rows.get(`${hari}|${lokasiId}|${shiftId}`) || [];

  /**
   * Mengumpulkan semua guru yang bertugas di lokasi ini beserta shift-shiftnya.
   * Mendukung multi-guru per lokasi.
   */
  const grupArea = (hari: string, lokasiId: string) => {
    const g = new Map<string, PiketShift[]>();
    for (const s of waktu) {
      const list = petugas(hari, lokasiId, s.id);
      for (const j of list) {
        const ada = g.get(j.guru_id);
        if (ada) {
          if (!ada.some(x => x.id === s.id)) ada.push(s);
        } else {
          g.set(j.guru_id, [s]);
        }
      }
    }
    return [...g.entries()].map(([guruId, shifts]) => ({ guruId, shifts }));
  };

  /** Header kelas mengikuti poster: diambil dari petugas waktu paling pagi. */
  const kelasHari = (hari: string) => {
    const s = waktu[0];
    if (!s) return '';
    const list = lokasiPapan
      .flatMap(l => petugas(hari, l.id, s.id))
      .map(j => (guruById.get(j.guru_id)?.kelas || '').trim())
      .filter(Boolean);
    return [...new Set(list)].join(' & ');
  };

  const sudahPadaHari = (guruId: string, hari: string, lokasiId: string) =>
    jadwals.some(j => j.status === 'aktif' && j.hari === hari && j.guru_id === guruId && j.lokasi_id !== lokasiId);

  /** Dihitung per hari+area — berapa pun waktu yang dipilih, satu area tetap satu titik. */
  const jumlahTitik = hariTampil.length * lokasiPapan.length;
  const jumlahTerisi = hariTampil.reduce(
    (n, h) => n + lokasiPapan.reduce((k, l) => k + (grupArea(h, l.id).length ? 1 : 0), 0), 0
  );

  const hasilCari = useMemo(() => {
    const q = query.toLowerCase().trim();
    const list = q ? guruPapan.filter(g => g.nama.toLowerCase().includes(q)) : guruPapan;
    return [...list].sort((a, b) => (bebanPapan[a.id]?.size || 0) - (bebanPapan[b.id]?.size || 0));
  }, [guruPapan, query, bebanPapan]);

  const targetPetugasList = useMemo(() => {
    if (!target) return [];
    return grupArea(target.hari, target.lokasi.id);
  }, [target, grupArea]);

  const toggleGuru = async (guruId: string) => {
    if (!target) return;
    const nama = guruById.get(guruId)?.nama || 'Guru';
    const sudah = targetPetugasList.some(p => p.guruId === guruId);
    if (sudah) {
      const ok = await hapusSatuPetugasHarian(target.hari, target.lokasi.id, guruId, waktuIds);
      if (ok) {
        toast({ title: `${nama} dihapus dari ${target.lokasi.nama}` });
      }
    } else {
      const ok = await tambahPetugasHarian(target.hari, target.lokasi.id, guruId, waktuIds);
      if (ok) {
        toast({
          title: 'Petugas ditambahkan',
          description: `${nama} menjaga ${target.lokasi.nama} pada ${target.hari} (${waktu.length} waktu).`,
        });
      }
    }
  };

  const hapusSatuGuru = async (guruId: string) => {
    if (!target) return;
    const nama = guruById.get(guruId)?.nama || 'Guru';
    const ok = await hapusSatuPetugasHarian(target.hari, target.lokasi.id, guruId, waktuIds);
    if (ok) {
      toast({ title: `${nama} dihapus dari ${target.lokasi.nama}` });
    }
  };

  const hapusSemuaTarget = async () => {
    if (!target) return;
    const ok = await hapusPetugasHarian(target.hari, target.lokasi.id, waktuIds);
    if (ok) {
      toast({ title: `Semua petugas di ${target.lokasi.nama} pada ${target.hari} dikosongkan` });
      setTarget(null);
    }
  };

  const chip = (aktif: boolean) => `px-3 py-1.5 rounded-xl text-xs font-bold touch-manipulation transition-colors border ${
    aktif ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-white text-slate-600 border-slate-200'
  }`;

  const hariIni = namaHariIni();

  return (
    <div className="space-y-3">
      {/* Pengendali papan: siapa yang ditampilkan dan jam berapa saja */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-sm space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-emerald-600">Papan Piket</p>
            <h2 className="text-lg font-black text-slate-900 leading-tight">
              {scope === 'ikhwan' ? 'Ikhwan' : 'Akhwat'} · {jumlahTerisi}/{jumlahTitik} area terisi
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={undo} disabled={!canUndo} className="h-9 w-9 p-0 rounded-xl bg-white">
              <Undo2 size={14} />
            </Button>
            <Button variant="outline" size="sm" onClick={redo} disabled={!canRedo} className="h-9 w-9 p-0 rounded-xl bg-white">
              <Redo2 size={14} />
            </Button>
          </div>
        </div>

        <div className="flex gap-1.5">
          <button type="button" className={chip(scope === 'ikhwan')} onClick={() => setScope('ikhwan')}>Ikhwan</button>
          <button type="button" className={chip(scope === 'akhwat')} onClick={() => setScope('akhwat')}>Akhwat</button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-0.5">Waktu</span>
          {shifts.map(s => (
            <button
              key={s.id}
              type="button"
              onClick={() => gantiWaktu(s.id, !waktuIds.includes(s.id))}
              title={`${s.nama} · ${rentang(s)}`}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                waktuIds.includes(s.id)
                  ? 'bg-sky-100 text-sky-900 border-sky-300'
                  : 'bg-white text-slate-400 border-slate-200'
              }`}
            >
              {s.nama} {rentang(s)}
            </button>
          ))}
          {shifts.length === 0 && <span className="text-xs text-slate-400">Belum ada shift.</span>}
        </div>

        <p className="text-[11px] text-slate-500 font-medium">
          Satu petugas memegang semua waktu pada hari itu. Ketuk baris untuk mengisi atau mengosongkan.
          {hariLibur.length > 0 && (
            <span className="ml-1 font-bold text-slate-400">
              {hariLibur.join(', ')} diliburkan — tidak ditampilkan.
            </span>
          )}
        </p>
      </div>

      {lokasiPapan.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center">
          <p className="font-bold text-slate-700">Belum ada lokasi untuk papan ini</p>
          <p className="text-sm text-slate-500 mt-1">
            Buka tab Lokasi lalu atur <em>jenis</em> lokasi menjadi Khusus Ikhwan atau Khusus Akhwat.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {hariTampil.map(hari => {
            const pair = kelasHari(hari);
            const aktif = hari === hariIni;
            return (
              <div key={hari} className={`rounded-2xl bg-white overflow-hidden border shadow-sm ${
                aktif ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-200/80'
              }`}>
                <div className="flex items-center gap-2.5 px-3 py-2.5 bg-gradient-to-r from-emerald-700 to-emerald-600 text-white">
                  <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <CalendarDays className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] sm:text-base font-black uppercase leading-none tracking-tight">{hari}</p>
                    {pair && (
                      <p className="text-[11px] font-bold text-emerald-100 mt-1 leading-snug">{pair}</p>
                    )}
                  </div>
                  {aktif && (
                    <span className="shrink-0 text-[9px] font-black uppercase bg-white/20 rounded-full px-2 py-1">hari ini</span>
                  )}
                </div>

                <div className="p-2 space-y-2">
                  {waktu.length === 0 && (
                    <p className="py-4 text-center text-xs text-slate-400 font-semibold">Pilih minimal satu waktu di atas.</p>
                  )}
                  {waktu.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl bg-sky-100 px-2.5 py-1.5">
                      <Clock className="w-4 h-4 text-sky-700 shrink-0" />
                      {waktu.map(s => (
                        <span key={s.id} className="text-[11px] font-black text-sky-900 tabular-nums">
                          {s.nama} {rentang(s)}
                        </span>
                      ))}
                    </div>
                  )}

                  {lokasiPapan.map(l => {
                    const grup = grupArea(hari, l.id);
                    const terisi = grup.length > 0;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => { setTarget({ hari, lokasi: l }); setQuery(''); }}
                        title={l.nama}
                        className={`w-full rounded-lg border px-2 py-1.5 text-left transition-colors ${
                          terisi ? 'bg-white border-slate-200 hover:border-emerald-300'
                            : 'bg-slate-50 border-dashed border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40'
                        }`}
                      >
                        <span className="flex items-stretch gap-2">
                          <span
                            className="w-1 shrink-0 rounded-full"
                            style={{ backgroundColor: terisi ? warnaLokasi(l.warna) : '#e2e8f0' }}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-1">
                              <span className="block text-[11px] font-black uppercase leading-tight tracking-tight text-slate-500 truncate">
                                {l.nama}
                              </span>
                              {grup.length > 1 && (
                                <span className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded px-1.5 py-0.2 shrink-0">
                                  {grup.length} guru
                                </span>
                              )}
                            </span>
                            {terisi ? (
                              <div className="space-y-0.5 mt-0.5">
                                {grup.map(({ guruId, shifts }) => (
                                  <div key={guruId} className="flex items-baseline justify-between gap-1">
                                    <span className="block text-[13px] sm:text-[13.5px] font-bold leading-snug text-slate-900 truncate">
                                      {guruById.get(guruId)?.nama || 'Petugas tak dikenal'}
                                    </span>
                                    {shifts.length < waktu.length && (
                                      <span className="text-[10px] font-black uppercase text-sky-700/80 shrink-0">
                                        {shifts.map(s => s.nama).join(' · ')}
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="mt-0.5 block text-[13.5px] font-bold leading-snug text-slate-300">Kosong</span>
                            )}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Panel pilihan petugas */}
      {target && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            aria-label="Tutup"
            onClick={() => { setTarget(null); setQuery(''); }}
          />
          <div className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-[1.75rem] sm:rounded-t-2xl bg-white shadow-2xl pb-[env(safe-area-inset-bottom)]">
            <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-slate-100 px-4 pt-3 pb-3 z-10">
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-3" />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-base font-black text-slate-900">{target.hari} · {target.lokasi.nama}</p>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Berlaku untuk {waktu.length} waktu: {waktu.map(s => s.nama).join(', ') || '—'}
                  </p>
                </div>
                <button type="button" onClick={() => { setTarget(null); setQuery(''); }} aria-label="Tutup" className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 shrink-0">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3">
              {/* Petugas aktif saat ini */}
              {targetPetugasList.length > 0 && (
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      Petugas Bertugas ({targetPetugasList.length} orang):
                    </span>
                    <button
                      type="button"
                      onClick={hapusSemuaTarget}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Kosongkan Semua
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {targetPetugasList.map(({ guruId }) => {
                      const g = guruById.get(guruId);
                      return (
                        <span
                          key={guruId}
                          className="inline-flex items-center gap-1.5 bg-emerald-600 text-white pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-bold shadow-sm"
                        >
                          <span>{g?.nama || 'Petugas'}</span>
                          <button
                            type="button"
                            onClick={() => hapusSatuGuru(guruId)}
                            className="p-0.5 hover:bg-emerald-700 rounded transition-colors"
                            title="Hapus petugas ini"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  placeholder="Cari nama guru untuk ditambah/dikurangi…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                {hasilCari.map(guru => {
                  const sedang = targetPetugasList.some(p => p.guruId === guru.id);
                  const diAreaLain = sudahPadaHari(guru.id, target.hari, target.lokasi.id);
                  const hariDipegang = bebanPapan[guru.id]?.size || 0;
                  return (
                    <button
                      key={guru.id}
                      type="button"
                      onClick={() => toggleGuru(guru.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center gap-2.5 transition-colors ${
                        sedang
                          ? 'bg-emerald-50 text-emerald-950 border-emerald-300 ring-1 ring-emerald-200'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
                      }`}
                    >
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold truncate">{guru.nama}</span>
                        <span className={`block text-[11px] font-semibold truncate ${sedang ? 'text-emerald-700' : 'text-slate-400'}`}>
                          {[guru.mapel, guru.kelas].filter(Boolean).join(' · ') || 'tanpa mapel/kelas'}
                        </span>
                      </span>
                      {sedang ? (
                        <span className="shrink-0 text-[10px] font-black uppercase bg-emerald-600 text-white rounded-full px-2.5 py-1 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Bertugas
                        </span>
                      ) : (
                        <span className={`shrink-0 text-[10px] font-black rounded-full px-2 py-1 ${
                          diAreaLain ? 'bg-sky-50 text-sky-700 border border-sky-200' : hariDipegang ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          {diAreaLain ? 'juga di area lain' : hariDipegang ? `${hariDipegang} hari` : '+ Tambah'}
                        </span>
                      )}
                    </button>
                  );
                })}
                {hasilCari.length === 0 && (
                  <p className="py-6 text-center text-sm text-slate-400 font-semibold">
                    {guruPapan.length === 0
                      ? `Belum ada guru ${scope === 'ikhwan' ? 'Ikhwan' : 'Akhwat'} yang aktif. Atur di tab Guru.`
                      : 'Nama tidak ditemukan.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
