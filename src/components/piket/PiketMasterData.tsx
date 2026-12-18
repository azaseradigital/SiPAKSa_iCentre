import React, { useState } from 'react';
import { usePiketScheduler, PiketGuru, PiketLokasi, PiketShift } from '@/hooks/usePiketScheduler';
import { Button } from '@/components/ui/button';
import { Trash2, Edit, Plus, Users, MapPin, Clock, RotateCcw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import KonfirmasiModal from '@/components/piket/KonfirmasiModal';

type Konfirmasi =
  | { kind: 'hapus'; judul: string; catatan: React.ReactNode; jalankan: () => Promise<void> }
  | null;

function GuruBaris({ guru, onSimpan, onReset, onHapusReset }: {
  guru: PiketGuru;
  onSimpan: (v: { mapel: string; kelas: string }) => Promise<void>;
  onReset: () => void;
  onHapusReset: boolean;
}) {
  const [mapel, setMapel] = useState(guru.mapel || '');
  const [kelas, setKelas] = useState(guru.kelas || '');
  const [proses, setProses] = useState(false);
  const berubah = mapel !== (guru.mapel || '') || kelas !== (guru.kelas || '');

  const simpan = async () => {
    setProses(true);
    await onSimpan({ mapel, kelas });
    setProses(false);
  };

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex-1 min-w-[130px]">
        <label className="block text-[11px] font-bold text-slate-400 mb-1">Mapel</label>
        <input
          value={mapel}
          onChange={e => setMapel(e.target.value)}
          placeholder="mis. Tahfizh"
          className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-indigo-500"
        />
      </div>
      <div className="w-28">
        <label className="block text-[11px] font-bold text-slate-400 mb-1">Kelas</label>
        <input
          value={kelas}
          onChange={e => setKelas(e.target.value)}
          placeholder="mis. 7A"
          className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-indigo-500"
        />
      </div>
      <div className="flex gap-1">
        <Button
          size="sm"
          disabled={!berubah || proses}
          onClick={simpan}
          className={`rounded-lg h-8 text-xs ${berubah ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : 'bg-slate-100 text-slate-400'}`}
        >
          {proses ? 'Menyimpan…' : 'Simpan'}
        </Button>
        {onHapusReset && (
          <Button
            size="sm"
            variant="ghost"
            onClick={onReset}
            title="Kembalikan ke pengaturan awal"
            className="rounded-lg h-8 text-xs text-slate-500 hover:bg-slate-100"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default function PiketMasterData({ type }: { type: 'guru' | 'lokasi' | 'shift' }) {
  const {
    gurus, lokasis, shifts, jadwals,
    updateGuru, resetGuru, addLokasi, updateLokasi, deleteLokasi,
    addShift, updateShift, deleteShift,
  } = usePiketScheduler();
  const { toast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi>(null);

  // States for new item
  const [nama, setNama] = useState('');
  const [warna, setWarna] = useState('blue');
  const [jamMulai, setJamMulai] = useState('');
  const [jamSelesai, setJamSelesai] = useState('');
  const [jenis, setJenis] = useState('umum');
  const [lokasiIds, setLokasiIds] = useState<string[]>([]);

  const jadwalLokasi = (id: string) => jadwals.filter(j => j.lokasi_id === id).length;
  const jadwalShift = (id: string) => jadwals.filter(j => j.shift_id === id).length;

  const resetForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setNama('');
    setWarna('blue');
    setJenis('umum');
    setJamMulai('');
    setJamSelesai('');
    setLokasiIds([]);
  };

  const handleSave = async () => {
    if (!nama.trim()) return toast({ title: 'Nama belum diisi', variant: 'destructive' });

    if (type === 'lokasi') {
      if (editingId) await updateLokasi(editingId, { nama, jenis, warna });
      else await addLokasi({ nama, jenis, warna });
    } else if (type === 'shift') {
      if (editingId) await updateShift(editingId, { nama, jam_mulai: jamMulai, jam_selesai: jamSelesai, lokasi_ids: lokasiIds });
      else await addShift({ nama, jam_mulai: jamMulai, jam_selesai: jamSelesai, lokasi_ids: lokasiIds });
    }

    resetForm();
  };

  const startAdd = () => {
    resetForm();
    setIsAdding(true);
  };

  const startEditLokasi = (lokasi: any) => {
    setEditingId(lokasi.id);
    setNama(lokasi.nama);
    setJenis(lokasi.jenis);
    setWarna(lokasi.warna || 'blue');
    setIsAdding(true);
  };

  const startEditShift = (shift: any) => {
    setEditingId(shift.id);
    setNama(shift.nama);
    setJamMulai(shift.jam_mulai);
    setJamSelesai(shift.jam_selesai);
    setLokasiIds(shift.lokasi_ids || []);
    setIsAdding(true);
  };

  const tanyakanHapus = (judul: string, catatan: React.ReactNode, jalankan: () => Promise<void>) =>
    setKonfirmasi({ kind: 'hapus', judul, catatan, jalankan });

  const jalankanKonfirmasi = async () => {
    const k = konfirmasi;
    setKonfirmasi(null);
    if (k) await k.jalankan();
  };

  const hapusLokasi = (l: PiketLokasi) => {
    const jumlah = jadwalLokasi(l.id);
    tanyakanHapus(
      'Hapus lokasi',
      jumlah > 0
        ? <><strong>{l.nama}</strong> masih dipakai <strong>{jumlah} penugasan</strong>. Jadwalnya akan kehilangan lokasi ini dan perlu disusun ulang. Lanjutkan?</>
        : <><strong>{l.nama}</strong> akan dihapus dari daftar lokasi piket.</>,
      () => deleteLokasi(l.id),
    );
  };

  const hapusShift = (s: PiketShift) => {
    const jumlah = jadwalShift(s.id);
    tanyakanHapus(
      'Hapus shift',
      jumlah > 0
        ? <><strong>{s.nama}</strong> masih dipakai <strong>{jumlah} penugasan</strong>. Jadwal shift ini akan hilang dari kalender. Lanjutkan?</>
        : <><strong>{s.nama}</strong> ({s.jam_mulai}–{s.jam_selesai}) akan dihapus dari daftar shift.</>,
      () => deleteShift(s.id),
    );
  };

  const hasilGuru = gurus.filter(g => g.nama.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm">
      <div className="flex justify-between items-center gap-3 mb-4 sm:mb-6">
        <h3 className="text-base sm:text-lg font-black text-slate-800 flex items-center gap-2 min-w-0">
          {type === 'guru' && <Users className="w-5 h-5 text-indigo-500 shrink-0" />}
          {type === 'lokasi' && <MapPin className="w-5 h-5 text-emerald-500 shrink-0" />}
          {type === 'shift' && <Clock className="w-5 h-5 text-orange-500 shrink-0" />}
          <span className="truncate">Data {type === 'guru' ? 'Guru' : type === 'lokasi' ? 'Lokasi' : 'Shift'}</span>
        </h3>
        {!isAdding && type !== 'guru' && (
          <Button onClick={startAdd} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-10 shrink-0">
            <Plus className="w-4 h-4 mr-1" /> Tambah
          </Button>
        )}
      </div>

      {type === 'guru' && (
        <div className="mb-6">
          <p className="text-xs text-slate-500 mb-2">
            Mapel dan kelas hanya mengubah tampilan guru di jadwal piket. Nama asal guru tetap mengikuti data staf.
          </p>
          <input
            type="text"
            placeholder="Cari nama guru..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>
      )}

      {isAdding && type !== 'guru' && (
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 mb-6 flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-bold text-slate-500 mb-1">Nama</label>
            <input
              type="text"
              value={nama}
              onChange={e => setNama(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-indigo-500"
              placeholder={`Nama ${type}...`}
            />
          </div>

          {type === 'lokasi' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Jenis</label>
                <select value={jenis} onChange={e => setJenis(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none">
                  <option value="umum">Umum (Ikhwan & Akhwat)</option>
                  <option value="ikhwan">Khusus Ikhwan</option>
                  <option value="akhwat">Khusus Akhwat</option>
                  {!['umum', 'ikhwan', 'akhwat'].includes(jenis) && <option value={jenis}>{jenis} (nilai lama)</option>}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Warna</label>
                <select value={warna} onChange={e => setWarna(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none">
                  <option value="blue">Biru</option>
                  <option value="green">Hijau</option>
                  <option value="orange">Orange</option>
                  <option value="purple">Ungu</option>
                  <option value="rose">Merah</option>
                </select>
              </div>
            </>
          )}

          {type === 'shift' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Jam Mulai</label>
                <input type="time" value={jamMulai} onChange={e => setJamMulai(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Jam Selesai</label>
                <input type="time" value={jamSelesai} onChange={e => setJamSelesai(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm focus:outline-none" />
              </div>
              <div className="w-full mt-2">
                <label className="block text-xs font-bold text-slate-500 mb-2">Lokasi yang Berlaku (Kosongkan jika berlaku untuk semua)</label>
                <div className="flex flex-wrap gap-2">
                  {lokasis.map(lok => (
                    <label key={lok.id} className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-lg cursor-pointer hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={lokasiIds.includes(lok.id)}
                        onChange={(e) => {
                          if (e.target.checked) setLokasiIds([...lokasiIds, lok.id]);
                          else setLokasiIds(lokasiIds.filter(id => id !== lok.id));
                        }}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm font-medium text-slate-700">{lok.nama}</span>
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="flex gap-2 w-full sm:w-auto mt-2">
            <Button onClick={handleSave} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl">
              {editingId ? 'Update' : 'Simpan'}
            </Button>
            <Button variant="ghost" onClick={resetForm} className="text-slate-500 hover:bg-slate-200 rounded-xl">
              Batal
            </Button>
          </div>
        </div>
      )}

      {/* Mobile cards */}
      <div className="sm:hidden space-y-2">
        {type === 'guru' && hasilGuru.map(g => (
          <div key={g.id} className="rounded-2xl border border-slate-200 px-3.5 py-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-slate-800 text-sm truncate">{g.nama}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{g.gender === 'L' ? 'Ikhwan' : 'Akhwat'} · {g.aktif ? 'Aktif' : 'Nonaktif'}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => updateGuru(g.id, { aktif: !g.aktif })} className="rounded-xl text-xs shrink-0 h-9">
                {g.aktif ? 'Nonaktif' : 'Aktifkan'}
              </Button>
            </div>
            <GuruBaris
              guru={g}
              onSimpan={v => updateGuru(g.id, v)}
              onReset={() => tanyakanHapus(
                'Kembalikan pengaturan guru',
                <>Pengaturan khusus <strong>{g.nama}</strong> (aktif/nonaktif, mapel, kelas) akan dihapus. Nama guru tetap muncul dari data staf.</>,
                () => resetGuru(g.id),
              )}
              onHapusReset={Boolean(g.mapel || g.kelas || !g.aktif)}
            />
          </div>
        ))}
        {type === 'lokasi' && lokasis.map(l => (
          <div key={l.id} className="rounded-2xl border border-slate-200 px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-slate-800 text-sm truncate">{l.nama}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{l.jenis} · {jadwalLokasi(l.id)} penugasan</p>
            </div>
            <div className="flex gap-1 shrink-0">
              <Button variant="ghost" size="icon" onClick={() => startEditLokasi(l)} className="text-emerald-600 hover:bg-emerald-50 rounded-xl">
                <Edit className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => hapusLokasi(l)} className="text-rose-500 hover:bg-rose-50 rounded-xl">
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
        {type === 'shift' && shifts.map(s => (
          <div key={s.id} className="rounded-2xl border border-slate-200 px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-slate-800 text-sm truncate">{s.nama}</p>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5">{s.jam_mulai}–{s.jam_selesai} · {jadwalShift(s.id)} penugasan</p>
            </div>
            <div className="flex gap-1 shrink-0">
              <Button variant="ghost" size="icon" onClick={() => startEditShift(s)} className="text-emerald-600 hover:bg-emerald-50 rounded-xl">
                <Edit className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => hapusShift(s)} className="text-rose-500 hover:bg-rose-50 rounded-xl">
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-black text-slate-400 uppercase bg-slate-50/50">
              <th className="py-3 px-4">Nama</th>
              {type === 'guru' && <th className="py-3 px-4 text-center">Gender</th>}
              {type === 'guru' && <th className="py-3 px-4 text-center">Status</th>}
              {type === 'guru' && <th className="py-3 px-4">Mapel / Kelas</th>}
              {type === 'lokasi' && <th className="py-3 px-4 text-center">Jenis</th>}
              {type === 'lokasi' && <th className="py-3 px-4 text-center">Warna Label</th>}
              {type === 'lokasi' && <th className="py-3 px-4 text-center">Pakai</th>}
              {type === 'shift' && <th className="py-3 px-4 text-center">Waktu</th>}
              {type === 'shift' && <th className="py-3 px-4 text-center">Pakai</th>}
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {type === 'guru' && hasilGuru.map(g => (
              <tr key={g.id} className="hover:bg-slate-50/50">
                <td className="py-3 px-4 font-bold text-slate-700">{g.nama}</td>
                <td className="py-3 px-4 text-center">{g.gender === 'L' ? 'Ikhwan' : 'Akhwat'}</td>
                <td className="py-3 px-4 text-center">
                  <span className={`px-2 py-1 text-xs font-bold rounded-lg ${g.aktif ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                    {g.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="py-3 px-4">
                  <GuruBaris
                    guru={g}
                    onSimpan={async v => { await updateGuru(g.id, v); }}
                    onReset={() => tanyakanHapus(
                      'Kembalikan pengaturan guru',
                      <>Pengaturan khusus <strong>{g.nama}</strong> (aktif/nonaktif, mapel, kelas) akan dihapus. Nama guru tetap muncul dari data staf.</>,
                      () => resetGuru(g.id),
                    )}
                    onHapusReset={Boolean(g.mapel || g.kelas || !g.aktif)}
                  />
                </td>
                <td className="py-3 px-4 text-right">
                  <Button variant="ghost" size="sm" onClick={() => updateGuru(g.id, { aktif: !g.aktif })} className="text-emerald-700 hover:bg-emerald-50 text-xs rounded-lg">
                    {g.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                </td>
              </tr>
            ))}

            {type === 'lokasi' && lokasis.map(l => (
              <tr key={l.id} className="hover:bg-slate-50/50">
                <td className="py-3 px-4 font-bold text-slate-700">{l.nama}</td>
                <td className="py-3 px-4 text-center text-slate-500">{l.jenis}</td>
                <td className="py-3 px-4 text-center">
                  <span className="px-2 py-1 rounded-md text-xs font-bold bg-slate-100 text-slate-600">{l.warna}</span>
                </td>
                <td className="py-3 px-4 text-center text-xs text-slate-500">{jadwalLokasi(l.id)} jadwal</td>
                <td className="py-3 px-4 text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" onClick={() => startEditLokasi(l)} className="text-emerald-600 hover:bg-emerald-50 w-8 h-8 rounded-lg">
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => hapusLokasi(l)} className="text-rose-500 hover:bg-rose-50 w-8 h-8 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}

            {type === 'shift' && shifts.map(s => (
              <tr key={s.id} className="hover:bg-slate-50/50">
                <td className="py-3 px-4 font-bold text-slate-700">{s.nama}</td>
                <td className="py-3 px-4 text-center text-slate-500 font-mono text-xs">{s.jam_mulai} - {s.jam_selesai}</td>
                <td className="py-3 px-4 text-center text-xs text-slate-500">{jadwalShift(s.id)} jadwal</td>
                <td className="py-3 px-4 text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" onClick={() => startEditShift(s)} className="text-emerald-600 hover:bg-emerald-50 w-8 h-8 rounded-lg">
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => hapusShift(s)} className="text-rose-500 hover:bg-rose-50 w-8 h-8 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}

            {((type === 'guru' && hasilGuru.length === 0) || (type === 'lokasi' && lokasis.length === 0) || (type === 'shift' && shifts.length === 0)) && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                  {type === 'guru' && searchQuery ? 'Tidak ada guru dengan nama itu.' : 'Belum ada data. Silakan tambah data baru.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <KonfirmasiModal
        open={Boolean(konfirmasi)}
        title={konfirmasi?.judul || ''}
        description={konfirmasi?.catatan || ''}
        confirmLabel="Ya, lanjutkan"
        onConfirm={jalankanKonfirmasi}
        onClose={() => setKonfirmasi(null)}
      />
    </div>
  );
}
