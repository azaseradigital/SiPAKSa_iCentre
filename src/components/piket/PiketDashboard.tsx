import React, { useState, useRef, useMemo } from 'react';
import {
  usePiketScheduler, HARI, lokasiCocokShift, namaHariIni,
} from '@/hooks/usePiketScheduler';
import {
  Users, MapPin, Clock, CalendarDays, Sparkles, Upload, Download,
  AlertTriangle, FileSpreadsheet, Wand2, RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exportJadwalToPDF, exportJadwalToExcel, parseExcelToJadwals } from '@/utils/piketExportImport';
import { useToast } from '@/hooks/use-toast';
import KonfirmasiModal from '@/components/piket/KonfirmasiModal';

const HARI_SHORT: Record<string, string> = {
  Senin: 'Sen', Selasa: 'Sel', Rabu: 'Rab', Kamis: 'Kam',
  Jumat: 'Jum', Sabtu: 'Sab', Ahad: 'Ahd',
};

export default function PiketDashboard({ onTabChange }: { onTabChange: (tab: string) => void }) {
  const {
    gurus, lokasis, shifts, jadwals, kesiapanHari, bebanPerGuru,
    isiSlotKosong, importJadwals, selectedHari, setSelectedHari, setActiveShiftId,
    semester, tahunAjaran,
  } = usePiketScheduler();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const [hariDipilih, setHariDipilih] = useState<string[]>([...HARI]);
  const [shiftDipilih, setShiftDipilih] = useState<string[]>([]);
  const [susunUlang, setSusunUlang] = useState(false);
  const [konfirmasiGenerate, setKonfirmasiGenerate] = useState(false);
  const [proses, setProses] = useState(false);

  const toggle = (list: string[], setList: (v: string[]) => void, value: string) =>
    setList(list.includes(value) ? list.filter(v => v !== value) : [...list, value]);

  const targetHari = HARI.filter(h => hariDipilih.includes(h));
  const targetShift = shifts.filter(s => shiftDipilih.length === 0 || shiftDipilih.includes(s.id));

  /** Prakiraan titik yang akan diisi — pakai aturan yang sama seperti isiSlotKosong. */
  const prakiraan = useMemo(() => {
    let kosong = 0;
    let terisi = 0;
    for (const hari of targetHari) {
      for (const shift of targetShift) {
        for (const lok of lokasis.filter(l => lokasiCocokShift(l, shift))) {
          const ada = jadwals.some(
            j => j.hari === hari && j.shift_id === shift.id && j.lokasi_id === lok.id && j.status === 'aktif'
          );
          if (ada) terisi += 1; else kosong += 1;
        }
      }
    }
    return { kosong, terisi, akanDiisi: susunUlang ? kosong + terisi : kosong };
  }, [targetHari, targetShift, lokasis, jadwals, susunUlang]);

  const gurusAktif = useMemo(() => gurus.filter(g => g.aktif), [gurus]);
  const totalTitikKosong = HARI.reduce((sum, h) => {
    const k = kesiapanHari[h] || { total: 0, terisi: 0, libur: false };
    return sum + (k.libur ? 0 : Math.max(0, k.total - k.terisi));
  }, 0);

  const hitungan = useMemo(() => {
    const nilai = gurusAktif.map(g => bebanPerGuru[g.id] || 0);
    const maks = nilai.length ? Math.max(...nilai) : 1;
    const rata = nilai.length ? nilai.reduce((a, b) => a + b, 0) / nilai.length : 0;
    return { maks: Math.max(maks, 1), rata };
  }, [gurusAktif, bebanPerGuru]);

  const urutanGuru = useMemo(
    () => [...gurusAktif].sort((a, b) => (bebanPerGuru[b.id] || 0) - (bebanPerGuru[a.id] || 0)),
    [gurusAktif, bebanPerGuru]
  );
  const belumAdaJadwal = gurusAktif.filter(g => (bebanPerGuru[g.id] || 0) === 0);

  const jalankanIsiSlot = async () => {
    setKonfirmasiGenerate(false);
    setProses(true);
    await isiSlotKosong({ hariList: targetHari, shiftIds: shiftDipilih, susunUlang });
    setProses(false);
  };

  const lompatKeSlot = (hari: string, shiftId: string) => {
    setSelectedHari(hari);
    setActiveShiftId(shiftId);
    onTabChange('calendar');
  };

  const siapJalankan = targetHari.length > 0 && targetShift.length > 0 && prakiraan.akanDiisi > 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Pengisi petugas otomatis */}
      <div className="bg-white dark:bg-card rounded-2xl sm:rounded-3xl border border-slate-100 dark:border-border shadow-sm overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-border flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Wand2 className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
              Isi Petugas Otomatis
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
              Setiap titik kebagian minimal satu petugas. Yang dipilih adalah guru dengan beban paling ringan.
            </p>
          </div>
          <span className={`shrink-0 text-[11px] font-black rounded-full px-2.5 py-1 border ${
            totalTitikKosong > 0 ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border-amber-100 dark:border-amber-800' : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-800'
          }`}>
            {totalTitikKosong} lubang
          </span>
        </div>

        <div className="px-4 sm:px-6 py-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">Hari</p>
              <div className="flex gap-2.5">
                <button type="button" onClick={() => setHariDipilih([...HARI])} className="text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-700">
                  Semua
                </button>
                <button type="button" onClick={() => setHariDipilih([namaHariIni()])} className="text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-700">
                  Hari ini
                </button>
                <button type="button" onClick={() => setHariDipilih([])} className="text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600">
                  Bersihkan
                </button>
              </div>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {HARI.map(h => {
                const k = kesiapanHari[h] || { total: 0, terisi: 0, libur: false };
                const kurang = !k.libur && k.total - k.terisi > 0;
                const terpilih = hariDipilih.includes(h);
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => toggle(hariDipilih, setHariDipilih, h)}
                    className={`py-2 rounded-xl border text-[11px] font-bold relative ${
                      terpilih ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white dark:bg-card border-slate-200 dark:border-border text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {HARI_SHORT[h]}
                    <span className={`block text-[9px] font-medium ${terpilih ? 'text-emerald-100' : 'text-slate-600 dark:text-slate-300'}`}>
                      {k.libur ? 'libur' : `${k.terisi}/${k.total || 0}`}
                    </span>
                    {kurang && <span className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${terpilih ? 'bg-white dark:bg-card' : 'bg-amber-400'}`} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
              Shift <span className="font-medium normal-case tracking-normal">(tidak dipilih = semua shift)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {shifts.map(s => {
                const terpilih = shiftDipilih.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggle(shiftDipilih, setShiftDipilih, s.id)}
                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
                      terpilih ? 'bg-primary text-primary-foreground border-primary' : 'bg-white dark:bg-card border-slate-200 dark:border-border text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s.nama} · {s.jam_mulai}
                  </button>
                );
              })}
              {shifts.length === 0 && (
                <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold">Belum ada shift — tambahkan di tab Shift.</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSusunUlang(false)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                !susunUlang ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200' : 'bg-white dark:bg-card border-slate-200 dark:border-border text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Hanya isi yang kosong
            </button>
            <button
              type="button"
              onClick={() => setSusunUlang(true)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                susunUlang ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200' : 'bg-white dark:bg-card border-slate-200 dark:border-border text-slate-600 dark:text-slate-300'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Susun ulang hari terpilih
            </button>
          </div>

          <div className="bg-slate-50 dark:bg-muted/50 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 min-w-0">
              {targetHari.length === 0
                ? 'Pilih minimal satu hari.'
                : targetShift.length === 0
                  ? 'Belum ada shift untuk disusun.'
                  : (
                    <>
                      {susunUlang ? 'Akan disusun ulang ' : 'Akan diisi '}
                      <span className="text-emerald-700 dark:text-emerald-300">{prakiraan.akanDiisi} titik</span>
                      {!susunUlang && prakiraan.terisi > 0 && (
                        <span className="text-slate-600 dark:text-slate-300"> · {prakiraan.terisi} titik biarkan apa adanya</span>
                      )}
                    </>
                  )}
            </p>
            <Button
              onClick={() => setKonfirmasiGenerate(true)}
              disabled={proses || !siapJalankan}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl h-10 font-bold"
            >
              <Wand2 className="w-4 h-4 mr-2" />
              {proses ? 'Memproses…' : susunUlang ? 'Susun Ulang' : 'Isi Slot Kosong'}
            </Button>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
            Jadwal di luar hari/shift terpilih tidak berubah. Bisa dibatalkan lewat Undo di tab Jadwal.
          </p>
        </div>
      </div>

      {/* Ekspor / impor */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-3">
        <Button onClick={() => onTabChange('calendar')} className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm rounded-xl h-11 col-span-2 sm:col-auto">
          <CalendarDays className="w-4 h-4 mr-2" />
          Buka Jadwal {namaHariIni()}
        </Button>
        <Button
          variant="outline"
          onClick={() => exportJadwalToExcel(jadwals, gurus, lokasis, shifts)}
          className="rounded-xl h-11 border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-muted/50"
        >
          <FileSpreadsheet className="w-4 h-4 mr-2" />
          Excel
        </Button>
        <Button
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          className="rounded-xl h-11 border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-muted/50"
        >
          <Upload className="w-4 h-4 mr-2" />
          Import
        </Button>
        <input
          type="file"
          accept=".xlsx, .xls"
          className="hidden"
          ref={fileInputRef}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              toast({ title: 'Memproses file Excel…' });
              const baru = await parseExcelToJadwals(file, gurus, lokasis, shifts);
              if (baru.length > 0) {
                await importJadwals(baru);
              } else {
                toast({ title: 'Tidak ada data valid yang bisa diimpor', variant: 'destructive' });
              }
            } catch (err) {
              toast({ title: 'Gagal membaca file Excel', variant: 'destructive' });
            }
            if (fileInputRef.current) fileInputRef.current.value = '';
          }}
        />
        <Button
          variant="outline"
          onClick={() => exportJadwalToPDF(jadwals, gurus, lokasis, shifts)}
          className="rounded-xl h-11 border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-muted/50 col-span-2 sm:col-auto"
        >
          <Download className="w-4 h-4 mr-2" />
          Export PDF
        </Button>
      </div>

      {/* Kartu ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4">
        <div className="bg-white dark:bg-card p-3.5 sm:p-5 rounded-2xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-sm font-bold text-slate-600 dark:text-slate-300">Guru Aktif</p>
            <p className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100">{gurusAktif.length}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-card p-3.5 sm:p-5 rounded-2xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-400 flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-sm font-bold text-slate-600 dark:text-slate-300">Penugasan</p>
            <p className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100">{jadwals.length}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-card p-3.5 sm:p-5 rounded-2xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-sm font-bold text-slate-600 dark:text-slate-300">Lokasi</p>
            <p className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100">{lokasis.length}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-card p-3.5 sm:p-5 rounded-2xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-violet-50 dark:bg-violet-950/30 text-violet-700 dark:text-violet-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-sm font-bold text-slate-600 dark:text-slate-300">Shift</p>
            <p className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100">{shifts.length}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-card p-3.5 sm:p-5 rounded-2xl border border-slate-100 dark:border-border shadow-sm flex items-center gap-3 col-span-2 lg:col-span-1">
          <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${
            totalTitikKosong > 0 ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
          }`}>
            <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] sm:text-sm font-bold text-slate-600 dark:text-slate-300">Titik kosong</p>
            <p className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100">{totalTitikKosong}</p>
          </div>
        </div>
      </div>

      {/* Matriks kesiapan */}
      <div className="bg-white dark:bg-card rounded-2xl sm:rounded-3xl border border-slate-100 dark:border-border shadow-sm overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-border">
          <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100">Kesiapan Mingguan</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">
            Semester {semester} · TA {tahunAjaran} · angka = petugas dibanding jumlah titik. Ketuk untuk menata.
          </p>
        </div>
        {shifts.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-slate-600 dark:text-slate-300">Belum ada shift.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-muted/50">
                  <th className="text-left px-3 py-2.5 font-black text-slate-600 dark:text-slate-300">Shift</th>
                  {HARI.map(h => (
                    <th key={h} className={`px-2 py-2.5 text-center font-black ${h === namaHariIni() ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'}`}>
                      {HARI_SHORT[h]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shifts.map(shift => {
                  const titik = lokasis.filter(l => lokasiCocokShift(l, shift)).length;
                  return (
                    <tr key={shift.id} className="border-t border-slate-100 dark:border-border">
                      <th className="text-left px-3 py-2 font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {shift.nama}
                        <span className="block text-[10px] font-mono text-slate-600 dark:text-slate-300 font-normal">{shift.jam_mulai}–{shift.jam_selesai}</span>
                      </th>
                      {HARI.map(hari => {
                        const baris = jadwals.filter(j => j.hari === hari && j.shift_id === shift.id);
                        const aktif = baris.filter(j => j.status === 'aktif').length;
                        const libur = baris.length > 0 && aktif === 0;
                        return (
                          <td key={hari} className="px-1.5 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => lompatKeSlot(hari, shift.id)}
                              className={`w-full py-1.5 rounded-lg font-black tabular-nums border ${
                                titik === 0
                                  ? 'bg-slate-50 dark:bg-muted/50 text-slate-300 border-slate-100 dark:border-border'
                                  : libur
                                    ? 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border italic text-[10px]'
                                    : aktif === 0
                                      ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                      : aktif < titik
                                        ? 'bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800'
                                        : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-100 dark:border-emerald-800'
                              }`}
                              title={`${shift.nama} · ${hari} — ${aktif} dari ${titik} titik`}
                            >
                              {titik === 0 ? '—' : libur ? 'libur' : `${aktif}/${titik}`}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-100 dark:border-border flex flex-wrap gap-3 text-[10px] font-bold text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800" /> lengkap</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-orange-100 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800" /> sebagian</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-100 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800" /> kosong</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-100 dark:bg-muted border border-slate-300 dark:border-border" /> libur</span>
        </div>
      </div>

      {/* Beban guru */}
      <div className="bg-white dark:bg-card p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-100 dark:border-border shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
            Beban Piket Guru
          </h3>
          <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
            Rata-rata {hitungan.rata.toFixed(1)}x per guru
          </p>
        </div>
        <div className="space-y-3 sm:space-y-4 max-h-[400px] overflow-y-auto pr-1">
          {urutanGuru.map(guru => {
            const count = bebanPerGuru[guru.id] || 0;
            const persen = (count / hitungan.maks) * 100;
            const berlebih = hitungan.rata > 0 && count > hitungan.rata * 1.5;
            return (
              <div key={guru.id} className="flex flex-col gap-1.5">
                <div className="flex justify-between items-center text-sm font-bold gap-2">
                  <span className="text-slate-700 dark:text-slate-200 truncate">{guru.nama}</span>
                  <span className={`shrink-0 text-xs ${
                    count === 0 ? 'text-amber-700 dark:text-amber-400' : berlebih ? 'text-rose-700 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'
                  }`}>
                    {count === 0 ? 'belum dapat' : `${count}x${berlebih ? ' · berlebih' : ''}`}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 dark:bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      count === 0 ? 'bg-slate-200 dark:bg-muted' : berlebih ? 'bg-rose-400' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${count === 0 ? 4 : Math.max(6, persen)}%` }}
                  />
                </div>
              </div>
            );
          })}
          {urutanGuru.length === 0 && (
            <p className="text-center py-8 text-slate-600 dark:text-slate-300 text-sm font-semibold">
              Belum ada guru aktif. Aktifkan guru di tab Guru.
            </p>
          )}
        </div>
        {belumAdaJadwal.length > 0 && (
          <p className="mt-4 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-800 rounded-xl px-3 py-2.5">
            {belumAdaJadwal.length} guru aktif belum masuk jadwal: {belumAdaJadwal.slice(0, 6).map(g => g.nama).join(', ')}
            {belumAdaJadwal.length > 6 && ' dst.'}
          </p>
        )}
      </div>

      <KonfirmasiModal
        open={konfirmasiGenerate}
        title={susunUlang ? 'Susun ulang hari terpilih?' : 'Isi slot kosong?'}
        tone={susunUlang ? 'danger' : 'primary'}
        confirmLabel={susunUlang ? 'Ya, susun ulang' : 'Ya, isi jadwal'}
        description={
          susunUlang ? (
            <>Penugasan pada <strong>{targetHari.join(', ')}</strong> ({targetShift.length} shift) dihapus lebih dulu, lalu disusun merata untuk {prakiraan.akanDiisi} titik. Jadwal di luar pilihan ini tetap utuh.</>
          ) : (
            <>Hanya <strong>{prakiraan.akanDiisi} titik kosong</strong> pada {targetHari.join(', ')} yang akan diisi. {prakiraan.terisi} titik yang sudah punya petugas tidak disentuh.</>
          )
        }
        onConfirm={jalankanIsiSlot}
        onClose={() => setKonfirmasiGenerate(false)}
      />
    </div>
  );
}
