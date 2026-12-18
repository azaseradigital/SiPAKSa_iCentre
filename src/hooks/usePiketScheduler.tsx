import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useAuthorizedStaff } from './useAuthorizedStaff';
import { useAuth } from '@/contexts/AuthContext';
import { piketJadwalApi, type PiketGuruOverrideDto } from '@/services/sipaksaApi';

export interface HistoryAction {
  id: string;
  type: 'ADD' | 'UPDATE' | 'DELETE' | 'BULK';
  collection: string;
  docId: string;
  previousData?: any;
  newData?: any;
}

export interface PiketGuru {
  id: string;
  nama: string;
  gender: 'L' | 'P';
  mapel?: string;
  kelas?: string;
  aktif: boolean;
}

export interface PiketLokasi {
  id: string;
  nama: string;
  jenis: string;
  warna: string;
}

export interface PiketShift {
  id: string;
  nama: string;
  jam_mulai: string;
  jam_selesai: string;
  lokasi_ids?: string[];
}

export interface JadwalRow {
  id?: string;
  semester: string;
  tahun_ajaran: string;
  hari: string;
  shift_id: string;
  lokasi_id: string;
  guru_id: string;
  partner_id?: string;
  status: 'aktif' | 'libur';
  keterangan?: string;
}

export interface PiketJadwal extends JadwalRow {
  id: string;
}

export const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'];

export const OPSI_SEMESTER = ['1', '2'];

/** Tahun ajaran pesantren berjalan: mulai bulan Juli. */
export function tahunAjaranBerjalan(d = new Date()): string {
  const awal = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1;
  return `${awal}/${awal + 1}`;
}

/** Semester ganjil Juli-Desember, genap Januari-Juni. */
export function semesterBerjalan(d = new Date()): string {
  return d.getMonth() <= 5 ? '2' : '1';
}

export function opsiTahunAjaran(): string[] {
  const awal = Number(tahunAjaranBerjalan().split('/')[0]);
  if (!Number.isFinite(awal)) return [tahunAjaranBerjalan()];
  return [awal - 1, awal, awal + 1].map(y => `${y}/${y + 1}`);
}

export function namaHariIni(d = new Date()): string {
  return HARI[(d.getDay() + 6) % 7];
}

/** Lokasi yang berlaku untuk sebuah shift; shift tanpa batasan berlaku untuk semua lokasi. */
export function lokasiCocokShift(lokasi: PiketLokasi, shift?: PiketShift | null): boolean {
  if (!shift?.lokasi_ids || shift.lokasi_ids.length === 0) return true;
  return shift.lokasi_ids.includes(lokasi.id);
}

export type PapanScope = 'ikhwan' | 'akhwat';

/**
 * Kolom `jenis` pada piket_lokasi dipakai sebagai pembatas area putra/putri.
 * Nilai lama ('Dalam'/'Luar') dan 'umum' berarti area tersebut tampil di kedua papan.
 */
export function scopeLokasi(jenis: string): PapanScope | 'umum' {
  const j = (jenis || '').toLowerCase().trim();
  if (['ikhwan', 'ikhwam', 'ikhwan', 'putra', 'l'].includes(j)) return 'ikhwan';
  if (['akhwat', 'akhowat', 'putri', 'p'].includes(j)) return 'akhwat';
  return 'umum';
}

export function lokasiUntukScope(lokasi: PiketLokasi, scope: PapanScope): boolean {
  const s = scopeLokasi(lokasi.jenis);
  return s === 'umum' || s === scope;
}

function acak<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const slotKey = (j: { hari: string; shift_id: string; lokasi_id: string }) =>
  `${j.hari}|${j.shift_id}|${j.lokasi_id}`;

function usePiketSchedulerState() {
  const { authorizedStaffList } = useAuthorizedStaff();
  const { displayName, currentUser } = useAuth();
  const { toast } = useToast();

  const [tahunAjaran, setTahunAjaran] = useState(() => tahunAjaranBerjalan());
  const [semester, setSemester] = useState(() => semesterBerjalan());

  const [guruOverrides, setGuruOverrides] = useState<Record<string, Partial<PiketGuruOverrideDto>>>({});
  const [lokasis, setLokasis] = useState<PiketLokasi[]>([]);
  const [shifts, setShifts] = useState<PiketShift[]>([]);
  const [semuaJadwals, setSemuaJadwals] = useState<PiketJadwal[]>([]);
  const [loading, setLoading] = useState(true);

  const [past, setPast] = useState<HistoryAction[]>([]);
  const [future, setFuture] = useState<HistoryAction[]>([]);

  // Pilihan hari/shift aktif disimpan di sini agar tab Ringkas bisa melompat ke lubang jadwal.
  const [selectedHari, setSelectedHari] = useState<string>(() => namaHariIni());
  const [activeShiftId, setActiveShiftId] = useState('');

  const userStr = displayName || currentUser?.email || 'Admin';

  const getGuruName = useCallback((guruId: string) => {
    return authorizedStaffList.find(s => s.id === guruId)?.name || guruId;
  }, [authorizedStaffList]);

  const logPiketAction = async (actionType: string, details: any, description?: string) => {
    try {
      let catatan = description || '';

      if (!catatan && actionType === 'ADD_JADWAL') {
        const lokasi = lokasis.find(l => l.id === details.lokasi_id)?.nama || 'Lokasi';
        catatan = `${userStr} menambahkan jadwal piket ${getGuruName(details.guru_id)} di ${lokasi} pada hari ${details.hari}`;
      } else if (!catatan && actionType === 'UPDATE_JADWAL') {
        const guruId = details.guru_id || semuaJadwals.find(j => j.id === details.id)?.guru_id || '';
        catatan = `${userStr} memindahkan/mengubah jadwal piket ${getGuruName(guruId)}`;
      } else if (!catatan && actionType === 'DELETE_JADWAL') {
        const existing = semuaJadwals.find(j => j.id === details.id);
        catatan = `${userStr} menghapus jadwal piket ${existing ? getGuruName(existing.guru_id) : 'guru'}`;
      } else if (!catatan && actionType === 'UNDO') {
        catatan = `${userStr} membatalkan (undo) aksi terakhir`;
      } else if (!catatan && actionType === 'REDO') {
        catatan = `${userStr} mengulangi (redo) aksi terakhir`;
      }

      await piketJadwalApi.writeAudit(actionType, details, catatan);
    } catch (e) {
      console.warn('Gagal mencatat log', e);
    }
  };

  const pushToPast = (action: HistoryAction) => {
    setPast(prev => [...prev, action]);
    setFuture([]);
  };

  const refresh = useCallback(async () => {
    try {
      const bundle = await piketJadwalApi.getBundle();
      setLokasis(bundle.lokasis as PiketLokasi[]);
      setShifts(bundle.shifts as PiketShift[]);
      setGuruOverrides(bundle.guruOverrides || {});
      setSemuaJadwals((bundle.jadwals as PiketJadwal[]).map(j => ({
        ...j,
        status: (j.status === 'libur' ? 'libur' : 'aktif') as 'aktif' | 'libur',
      })));
    } catch (e) {
      console.error('[usePiketScheduler] refresh failed', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    refresh();
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, [refresh]);

  const gurus = useMemo(() => {
    return authorizedStaffList.map(staff => {
      const override = guruOverrides[staff.id] || {};
      const staffGender = (staff.gender || '').toLowerCase().trim();
      const isPerempuan = staffGender.startsWith('p') || staffGender.startsWith('f') || staffGender === 'akhwat' || staffGender === 'perempuan';
      const isActive = override.aktif === false ? false : true;
      return {
        id: staff.id,
        nama: staff.name,
        gender: isPerempuan ? 'P' : 'L',
        aktif: isActive,
        mapel: override.mapel,
        kelas: override.kelas,
      } as PiketGuru;
    });
  }, [authorizedStaffList, guruOverrides]);

  /** Jadwal periode terpilih; baris tahun/semester lain tetap tersimpan dan tidak ikut tertimpa. */
  const jadwals = useMemo(
    () => semuaJadwals.filter(j => j.tahun_ajaran === tahunAjaran && j.semester === semester),
    [semuaJadwals, tahunAjaran, semester]
  );
  const jataLain = semuaJadwals.length - jadwals.length;

  const bebanPerGuru = useMemo(() => {
    const m: Record<string, number> = {};
    for (const j of jadwals) m[j.guru_id] = (m[j.guru_id] || 0) + 1;
    return m;
  }, [jadwals]);

  /** Kesiapan tiap hari: berapa titik (shift x lokasi) yang ada dan berapa yang sudah terisi. */
  const kesiapanHari = useMemo(() => {
    const m: Record<string, { total: number; terisi: number; libur: boolean }> = {};
    for (const h of HARI) m[h] = { total: 0, terisi: 0, libur: false };
    for (const shift of shifts) {
      const n = lokasis.filter(l => lokasiCocokShift(l, shift)).length;
      for (const h of HARI) m[h].total += n;
    }
    const aktif = new Set(jadwals.filter(j => j.status === 'aktif').map(slotKey));
    for (const key of aktif) {
      const hari = key.split('|')[0];
      if (m[hari]) m[hari].terisi += 1;
    }
    // Hari yang seluruh penugasannya ditandai libur tidak lagi dianggap lubang.
    for (const h of HARI) {
      const baris = jadwals.filter(j => j.hari === h);
      m[h].libur = baris.length > 0 && baris.every(j => j.status === 'libur');
    }
    return m;
  }, [shifts, lokasis, jadwals]);

  /** Semua aksi massal ditulis sekali jalan: baris periode lain dipertahankan, ID lama ikut terbawa. */
  const tulisPeriode = useCallback(async (rows: JadwalRow[]) => {
    const diLuarPeriode = semuaJadwals.filter(
      j => !(j.tahun_ajaran === tahunAjaran && j.semester === semester)
    );
    await piketJadwalApi.replaceJadwals([...diLuarPeriode, ...rows]);
  }, [semuaJadwals, tahunAjaran, semester]);

  const simpanBulk = useCallback(async (rows: JadwalRow[], action: string, catatan: string) => {
    const sebelum = jadwals;
    try {
      await tulisPeriode(rows);
      pushToPast({
        id: `${Date.now()}`,
        type: 'BULK',
        collection: 'piket_jadwal',
        docId: `${semester}/${tahunAjaran}`,
        previousData: sebelum,
        newData: rows,
      });
      await logPiketAction(action, { jumlah: rows.length }, catatan);
      await refresh();
      return true;
    } catch (e) {
      toast({ title: 'Gagal menyimpan jadwal', variant: 'destructive' });
      return false;
    }
  }, [jadwals, semester, tahunAjaran, tulisPeriode, refresh, toast]);

  type IsiSlotOpsi = { hariList: string[]; shiftIds: string[]; susunUlang: boolean };

  /**
   * Mengisi petugas sampai minimal satu orang per titik.
   * Mode biasa: hanya slot kosong yang disentuh. Mode susunUlang: hari/shift terpilih dikosongkan dulu.
   * Pembagian memakai beban terkecil supaya rata, bukan acak murni.
   */
  const isiSlotKosong = useCallback(async ({ hariList, shiftIds, susunUlang }: IsiSlotOpsi) => {
    const gurusAktif = gurus.filter(g => g.aktif);
    if (gurusAktif.length === 0) {
      toast({ title: 'Belum ada guru aktif', description: 'Aktifkan guru di tab Guru terlebih dahulu.', variant: 'destructive' });
      return 0;
    }

    const targetHari = HARI.filter(h => hariList.includes(h));
    const targetShift = shifts.filter(s => shiftIds.length === 0 || shiftIds.includes(s.id));
    if (targetHari.length === 0 || targetShift.length === 0) {
      toast({ title: 'Pilih minimal satu hari dan satu shift', variant: 'destructive' });
      return 0;
    }

    const hasil: JadwalRow[] = susunUlang
      ? jadwals.filter(j => !(targetHari.includes(j.hari) && targetShift.some(s => s.id === j.shift_id)))
      : [...jadwals];

    const beban: Record<string, number> = {};
    for (const j of hasil) beban[j.guru_id] = (beban[j.guru_id] || 0) + 1;

    let terisi = 0;
    let terlambat = 0;
    for (const hari of targetHari) {
      for (const shift of targetShift) {
        for (const lok of lokasis.filter(l => lokasiCocokShift(l, shift))) {
          const padaSlot = hasil.filter(
            j => j.hari === hari && j.shift_id === shift.id && j.lokasi_id === lok.id
          );
          if (padaSlot.length > 0) continue;

          const sudahBertugas = new Set(
            hasil.filter(j => j.hari === hari && j.shift_id === shift.id).map(j => j.guru_id)
          );
          const kandidat = gurusAktif.filter(g => !sudahBertugas.has(g.id));
          // Jika seluruh guru aktif sudah ada tugas di shift ini, izinkan guru bertugas di lokasi tambahan
          const daftarKandidat = kandidat.length > 0
            ? kandidat
            : gurusAktif.filter(g => !padaSlot.some(j => j.guru_id === g.id));
          if (daftarKandidat.length === 0) {
            terlambat += 1;
            continue;
          }

          const minim = Math.min(...daftarKandidat.map(g => beban[g.id] || 0));
          const setara = daftarKandidat.filter(g => (beban[g.id] || 0) === minim);
          const dipilih = acak(setara)[0];
          hasil.push({
            semester, tahun_ajaran: tahunAjaran, hari,
            shift_id: shift.id, lokasi_id: lok.id, guru_id: dipilih.id, status: 'aktif',
          });
          beban[dipilih.id] = (beban[dipilih.id] || 0) + 1;
          terisi += 1;
        }
      }
    }

    if (terisi === 0 && !susunUlang) {
      toast({
        title: 'Tidak ada slot yang perlu diisi',
        description: terlambat > 0
          ? `Semua guru aktif sudah bertugas di shift tersebut pada ${terlambat} titik.`
          : 'Titik terpilih sudah punya petugas.',
      });
      return 0;
    }

    const namaHari = targetHari.join(', ');
    const ok = await simpanBulk(
      hasil,
      susunUlang ? 'REBUILD_SLOTS' : 'AUTO_FILL_SLOTS',
      `${userStr} ${susunUlang ? 'menyusun ulang' : 'mengisi slot kosong'} jadwal piket ${namaHari} (${terisi} titik terisi)`
    );
    if (ok) {
      toast({
        title: susunUlang ? 'Jadwal tersusun ulang' : 'Slot kosong terisi',
        description: `${terisi} titik pada ${namaHari}${terlambat ? ` · ${terlambat} titik lolos karena guru sudah bertugas` : ''}`,
      });
    }
    return terisi;
  }, [gurus, shifts, lokasis, jadwals, semester, tahunAjaran, simpanBulk, toast, userStr]);

  const salinHari = useCallback(async (dariHari: string, keHari: string) => {
    const sumber = jadwals.filter(j => j.hari === dariHari);
    if (sumber.length === 0) {
      toast({ title: `Hari ${dariHari} masih kosong`, variant: 'destructive' });
      return false;
    }
    const salinan: JadwalRow[] = sumber.map(j => ({
      semester: j.semester,
      tahun_ajaran: j.tahun_ajaran,
      hari: keHari,
      shift_id: j.shift_id,
      lokasi_id: j.lokasi_id,
      guru_id: j.guru_id,
      partner_id: j.partner_id,
      status: j.status,
      keterangan: j.keterangan,
    }));
    const ok = await simpanBulk(
      [...jadwals.filter(j => j.hari !== keHari), ...salinan],
      'COPY_DAY',
      `${userStr} menyalin jadwal ${dariHari} ke ${keHari} (${salinan.length} penugasan)`
    );
    if (ok) {
      toast({
        title: `Jadwal ${keHari} diganti`,
        description: `${salinan.length} penugasan disalin dari ${dariHari}. Bisa dibatalkan dengan Undo.`,
      });
    }
    return ok;
  }, [jadwals, simpanBulk, toast, userStr]);

  const kosongkanHari = useCallback(async (hari: string) => {
    const terdampak = jadwals.filter(j => j.hari === hari);
    if (terdampak.length === 0) {
      toast({ title: `Hari ${hari} memang belum ada jadwal` });
      return false;
    }
    const ok = await simpanBulk(
      jadwals.filter(j => j.hari !== hari),
      'CLEAR_DAY',
      `${userStr} mengosongkan jadwal ${hari} (${terdampak.length} penugasan)`
    );
    if (ok) toast({ title: `Jadwal ${hari} dikosongkan`, description: `${terdampak.length} penugasan dihapus.` });
    return ok;
  }, [jadwals, simpanBulk, toast, userStr]);

  const tandaiLiburHari = useCallback(async (hari: string, libur: boolean) => {
    const target = jadwals.filter(j => j.hari === hari);
    if (target.length === 0) {
      toast({ title: `Hari ${hari} belum punya jadwal`, variant: 'destructive' });
      return false;
    }
    const lain = jadwals.filter(j => j.hari !== hari);
    const diubah = target.map(j => ({ ...j, status: (libur ? 'libur' : 'aktif') as 'aktif' | 'libur' }));
    const ok = await simpanBulk(
      [...lain, ...diubah],
      libur ? 'MARK_LIBUR' : 'MARK_AKTIF',
      `${userStr} menandai ${hari} ${libur ? 'LIBUR' : 'aktif kembali'} (${target.length} penugasan)`
    );
    if (ok) toast({ title: libur ? `${hari} ditandai libur` : `${hari} kembali aktif` });
    return ok;
  }, [jadwals, simpanBulk, toast, userStr]);

  const addJadwal = async (jadwal: Omit<JadwalRow, 'id' | 'semester' | 'tahun_ajaran'> & Partial<JadwalRow>) => {
    const payload: JadwalRow = {
      ...jadwal,
      semester: jadwal.semester || semester,
      tahun_ajaran: jadwal.tahun_ajaran || tahunAjaran,
      status: jadwal.status || 'aktif',
    };
    try {
      const { id } = await piketJadwalApi.addJadwal(payload as any);
      pushToPast({ id: Date.now().toString(), type: 'ADD', collection: 'piket_jadwal', docId: id, newData: payload });
      await logPiketAction('ADD_JADWAL', { ...payload, id });
      await refresh();
      return id;
    } catch (e) {
      toast({ title: 'Gagal menambah jadwal', variant: 'destructive' });
      return null;
    }
  };

  const updateJadwal = async (id: string, updates: Partial<JadwalRow>) => {
    try {
      const existing = semuaJadwals.find(j => j.id === id);
      await piketJadwalApi.updateJadwal(id, updates);
      if (existing) {
        pushToPast({
          id: Date.now().toString(),
          type: 'UPDATE',
          collection: 'piket_jadwal',
          docId: id,
          previousData: existing,
          newData: { ...existing, ...updates },
        });
      }
      await logPiketAction('UPDATE_JADWAL', { id, ...updates });
      await refresh();
    } catch (e) {
      toast({ title: 'Gagal mengubah jadwal', variant: 'destructive' });
    }
  };

  const deleteJadwal = async (id: string) => {
    try {
      const existing = semuaJadwals.find(j => j.id === id);
      await piketJadwalApi.deleteJadwal(id);
      if (existing) {
        pushToPast({ id: Date.now().toString(), type: 'DELETE', collection: 'piket_jadwal', docId: id, previousData: existing });
      }
      await logPiketAction('DELETE_JADWAL', { id });
      await refresh();
    } catch (e) {
      toast({ title: 'Gagal menghapus jadwal', variant: 'destructive' });
    }
  };

  const updateGuru = async (id: string, updates: Partial<PiketGuru>) => {
    try {
      await piketJadwalApi.updateGuru(id, updates);
      await refresh();
    } catch (e) {
      toast({ title: 'Gagal menyimpan data guru', variant: 'destructive' });
    }
  };

  const resetGuru = async (id: string) => {
    try {
      await piketJadwalApi.deleteGuru(id);
      await refresh();
      toast({ title: 'Pengaturan guru dikembalikan ke default' });
    } catch (e) {
      toast({ title: 'Gagal menghapus guru', variant: 'destructive' });
    }
  };

  const addLokasi = async (lokasi: Omit<PiketLokasi, 'id'>) => {
    try {
      await piketJadwalApi.addLokasi(lokasi);
      await refresh();
      toast({ title: 'Lokasi ditambahkan' });
    } catch (e) {
      toast({ title: 'Gagal menambah lokasi', variant: 'destructive' });
    }
  };

  const updateLokasi = async (id: string, updates: Partial<PiketLokasi>) => {
    try {
      await piketJadwalApi.updateLokasi(id, updates);
      await refresh();
      toast({ title: 'Lokasi diperbarui' });
    } catch (e) {
      toast({ title: 'Gagal mengubah lokasi', variant: 'destructive' });
    }
  };

  const deleteLokasi = async (id: string) => {
    try {
      await piketJadwalApi.deleteLokasi(id);
      await refresh();
      toast({ title: 'Lokasi dihapus' });
    } catch (e) {
      toast({ title: 'Gagal menghapus lokasi', variant: 'destructive' });
    }
  };

  const addShift = async (shift: Omit<PiketShift, 'id'>) => {
    try {
      await piketJadwalApi.addShift(shift);
      await refresh();
      toast({ title: 'Shift ditambahkan' });
    } catch (e) {
      toast({ title: 'Gagal menambah shift', variant: 'destructive' });
    }
  };

  const updateShift = async (id: string, updates: Partial<PiketShift>) => {
    try {
      await piketJadwalApi.updateShift(id, updates);
      await refresh();
      toast({ title: 'Shift diperbarui' });
    } catch (e) {
      toast({ title: 'Gagal mengubah shift', variant: 'destructive' });
    }
  };

  const deleteShift = async (id: string) => {
    try {
      await piketJadwalApi.deleteShift(id);
      await refresh();
      toast({ title: 'Shift dihapus' });
    } catch (e) {
      toast({ title: 'Gagal menghapus shift', variant: 'destructive' });
    }
  };

  /**
   * Pola papan poster: satu guru memegang satu lokasi untuk SEMUA waktu pada hari itu.
   * Baris lama pada (hari, lokasi, waktu terpilih) diganti, bukan ditumpuk.
   */
  const setPetugasHarian = useCallback(async (hari: string, lokasiId: string, guruId: string, shiftIds: string[]) => {
    if (shiftIds.length === 0) return false;
    const milikSlot = (j: JadwalRow) => j.hari === hari && j.lokasi_id === lokasiId && shiftIds.includes(j.shift_id);
    const baru: JadwalRow[] = shiftIds.map(shift_id => ({
      semester, tahun_ajaran: tahunAjaran, hari, shift_id, lokasi_id: lokasiId, guru_id: guruId, status: 'aktif',
    }));
    return simpanBulk(
      [...jadwals.filter(j => !milikSlot(j)), ...baru],
      'PAPAN_SET',
      `${userStr} menugaskan papan piket ${hari} (${baru.length} waktu) untuk ${getGuruName(guruId)}`
    );
  }, [jadwals, semester, tahunAjaran, simpanBulk, getGuruName, userStr]);

  const hapusPetugasHarian = useCallback(async (hari: string, lokasiId: string, shiftIds: string[]) => {
    const milikSlot = (j: JadwalRow) => j.hari === hari && j.lokasi_id === lokasiId && shiftIds.includes(j.shift_id);
    const terdampak = jadwals.filter(milikSlot);
    if (terdampak.length === 0) return false;
    return simpanBulk(
      jadwals.filter(j => !milikSlot(j)),
      'PAPAN_HAPUS',
      `${userStr} menghapus penugasan papan piket ${hari} (${terdampak.length} waktu)`
    );
  }, [jadwals, simpanBulk, userStr]);

  const tambahPetugasHarian = useCallback(async (hari: string, lokasiId: string, guruId: string, shiftIds: string[]) => {
    if (shiftIds.length === 0) return false;
    const sudahAda = (j: JadwalRow) =>
      j.hari === hari && j.lokasi_id === lokasiId && j.guru_id === guruId && shiftIds.includes(j.shift_id);
    const existing = jadwals.filter(j => !sudahAda(j));
    const baru: JadwalRow[] = shiftIds.map(shift_id => ({
      semester, tahun_ajaran: tahunAjaran, hari, shift_id, lokasi_id: lokasiId, guru_id: guruId, status: 'aktif',
    }));
    return simpanBulk(
      [...existing, ...baru],
      'PAPAN_TAMBAH',
      `${userStr} menugaskan ${getGuruName(guruId)} di ${hari} (${baru.length} waktu)`
    );
  }, [jadwals, semester, tahunAjaran, simpanBulk, getGuruName, userStr]);

  const hapusSatuPetugasHarian = useCallback(async (hari: string, lokasiId: string, guruId: string, shiftIds: string[]) => {
    const milikTarget = (j: JadwalRow) =>
      j.hari === hari && j.lokasi_id === lokasiId && j.guru_id === guruId && shiftIds.includes(j.shift_id);
    const terdampak = jadwals.filter(milikTarget);
    if (terdampak.length === 0) return false;
    return simpanBulk(
      jadwals.filter(j => !milikTarget(j)),
      'PAPAN_HAPUS_GURU',
      `${userStr} menghapus ${getGuruName(guruId)} dari ${hari} (${terdampak.length} waktu)`
    );
  }, [jadwals, simpanBulk, getGuruName, userStr]);

  const importJadwals = async (newJadwals: JadwalRow[]) => {
    const berStempel = newJadwals.map(j => ({ ...j, semester, tahun_ajaran: tahunAjaran }));
    const gabung = [...jadwals.filter(j => !berStempel.some(n => slotKey(n) === slotKey(j) && n.guru_id === j.guru_id)), ...berStempel];
    const ok = await simpanBulk(gabung, 'IMPORT_EXCEL', `${userStr} mengimpor jadwal dari Excel (${berStempel.length} baris)`);
    if (ok) toast({ title: 'Jadwal berhasil diimpor!', description: `${berStempel.length} baris masuk ke semester ${semester}/${tahunAjaran}.` });
  };

  const undo = async () => {
    if (past.length === 0) return;
    const action = past[past.length - 1];
    try {
      if (action.type === 'BULK') {
        await tulisPeriode(action.previousData || []);
      } else if (action.type === 'ADD') {
        await piketJadwalApi.deleteJadwal(action.docId);
      } else if (action.type === 'UPDATE' && action.previousData) {
        await piketJadwalApi.updateJadwal(action.docId, action.previousData);
      } else if (action.type === 'DELETE' && action.previousData) {
        await piketJadwalApi.addJadwal({ ...action.previousData, id: action.docId });
      }
      setPast(past.slice(0, -1));
      setFuture(prev => [action, ...prev]);
      await logPiketAction('UNDO', { action_id: action.id, tipe: action.type });
      await refresh();
      toast({ title: 'Aksi terakhir dibatalkan' });
    } catch (e) {
      toast({ title: 'Gagal membatalkan', variant: 'destructive' });
    }
  };

  const redo = async () => {
    if (future.length === 0) return;
    const action = future[0];
    try {
      if (action.type === 'BULK') {
        await tulisPeriode(action.newData || []);
      } else if (action.type === 'ADD' && action.newData) {
        await piketJadwalApi.addJadwal({ ...action.newData, id: action.docId });
      } else if (action.type === 'UPDATE' && action.newData) {
        await piketJadwalApi.updateJadwal(action.docId, action.newData);
      } else if (action.type === 'DELETE') {
        await piketJadwalApi.deleteJadwal(action.docId);
      }
      setFuture(future.slice(1));
      setPast(prev => [...prev, action]);
      await logPiketAction('REDO', { action_id: action.id, tipe: action.type });
      await refresh();
      toast({ title: 'Aksi diulangi' });
    } catch (e) {
      toast({ title: 'Gagal mengulangi', variant: 'destructive' });
    }
  };

  return {
    gurus, gurusAktif: gurus.filter(g => g.aktif), lokasis, shifts,
    jadwals, semuaJadwals, jataLain, loading,
    tahunAjaran, setTahunAjaran, semester, setSemester,
    selectedHari, setSelectedHari, activeShiftId, setActiveShiftId,
    bebanPerGuru, kesiapanHari, getGuruName,
    addJadwal, updateJadwal, deleteJadwal,
    isiSlotKosong, salinHari, kosongkanHari, tandaiLiburHari, importJadwals,
    setPetugasHarian, hapusPetugasHarian, tambahPetugasHarian, hapusSatuPetugasHarian,
    updateGuru, resetGuru,
    addLokasi, updateLokasi, deleteLokasi,
    addShift, updateShift, deleteShift,
    undo, redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    refresh,
  };
}

type SchedulerValue = ReturnType<typeof usePiketSchedulerState>;

const PiketSchedulerContext = createContext<SchedulerValue | null>(null);

export function PiketSchedulerProvider({ children }: { children: React.ReactNode }) {
  const value = usePiketSchedulerState();
  return <PiketSchedulerContext.Provider value={value}>{children}</PiketSchedulerContext.Provider>;
}

/** Satu instans data untuk seluruh tab — dipasangkan oleh JadwalPiketSchedulerPage. */
export const usePiketScheduler = () => {
  const ctx = useContext(PiketSchedulerContext);
  if (!ctx) throw new Error('usePiketScheduler harus dipakai di dalam <PiketSchedulerProvider>');
  return ctx;
};
