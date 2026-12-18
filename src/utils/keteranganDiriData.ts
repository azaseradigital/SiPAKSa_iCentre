/**
 * Data formulir "Keterangan Tentang Diri Peserta Didik".
 *
 * Isian diambil dari baris `students` di D1 (hasil sinkron API Hijrah). Feld
 * yang belum tersimpan di SiPAKSa — status dalam keluarga, anak ke, pekerjaan
 * orang tua, wali, sekolah asal, serta kelas/tanggal diterima — dibiarkan
 * kosong agar diisi tangan pada lembar cetak.
 */

export interface SumberDataKeteranganDiri {
  nama?: string | number | null;
  nisn?: string | number | null;
  tempatLahir?: string | null;
  tanggalLahir?: string | null;
  jenisKelamin?: string | null;
  alamat?: string | null;
  alamatOrtu?: string | null;
  hpOrtu?: string | null;
  namaAyah?: string | null;
  namaIbu?: string | null;
  namaOrangTua?: string | null;
  tingkat?: string | null;
}

export interface IsianKeteranganDiri {
  nama: string;
  nisn: string;
  tempatTanggalLahir: string;
  jenisKelamin: string;
  agama: string;
  statusDalamKeluarga: string;
  anakKe: string;
  alamat: string;
  teleponRumah: string;
  sekolahAsal: string;
  diterimaDiKelas: string;
  diterimaPadaTanggal: string;
  namaAyah: string;
  namaIbu: string;
  alamatOrangTua: string;
  teleponOrangTua: string;
  pekerjaanAyah: string;
  pekerjaanIbu: string;
  namaWali: string;
  alamatWali: string;
  teleponWali: string;
  pekerjaanWali: string;
}

export interface BarisKeteranganDiri {
  /** `undefined` untuk baris anak (a. Ayah, Di kelas, dst.). */
  nomor?: number;
  label: string;
  /** `undefined` = baris judul tanpa titik dua; `''` = titik dua + garis isi. */
  nilai?: string;
  sub?: boolean;
}

const AGAMA_DEFAULT = 'Islam';

const teks = (nilai: unknown): string => {
  if (nilai === null || nilai === undefined) return '';
  return String(nilai).trim();
};

/** Tanggal "YYYY-MM-DD" dibaca apa adanya supaya tidak bergeser satu hari. */
export function formatTanggalIndonesia(value?: string | null): string {
  const raw = teks(value);
  if (!raw) return '';

  const cocok = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (cocok) {
    const tanggal = new Date(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3]));
    if (!Number.isNaN(tanggal.getTime())) {
      return tanggal.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    }
  }

  const tanggal = new Date(raw);
  if (Number.isNaN(tanggal.getTime())) return raw;
  return tanggal.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function normalisasiJenisKelamin(value?: string | null): string {
  const raw = teks(value).toUpperCase();
  if (raw === 'L' || raw.includes('LAKI')) return 'Laki-laki';
  if (raw === 'P' || raw.includes('PEREMPUAN')) return 'Perempuan';
  return teks(value);
}

export function bangunIsianKeteranganDiri(sumber?: SumberDataKeteranganDiri | null): IsianKeteranganDiri {
  const s = sumber ?? {};
  const namaIbu = teks(s.namaIbu);
  const namaAyah = teks(s.namaAyah) || (namaIbu ? '' : teks(s.namaOrangTua));
  const alamat = teks(s.alamat);
  const tempatTanggalLahir = [teks(s.tempatLahir), formatTanggalIndonesia(s.tanggalLahir)]
    .filter(Boolean)
    .join(', ');

  return {
    nama: teks(s.nama),
    nisn: teks(s.nisn),
    tempatTanggalLahir,
    jenisKelamin: normalisasiJenisKelamin(s.jenisKelamin),
    agama: AGAMA_DEFAULT,
    statusDalamKeluarga: '',
    anakKe: '',
    alamat,
    teleponRumah: '',
    sekolahAsal: '',
    diterimaDiKelas: '',
    diterimaPadaTanggal: '',
    namaAyah,
    namaIbu,
    alamatOrangTua: teks(s.alamatOrtu) || alamat,
    teleponOrangTua: teks(s.hpOrtu),
    pekerjaanAyah: '',
    pekerjaanIbu: '',
    namaWali: '',
    alamatWali: '',
    teleponWali: '',
    pekerjaanWali: '',
  };
}

export function susunBarisKeteranganDiri(data: IsianKeteranganDiri): BarisKeteranganDiri[] {
  return [
    { nomor: 1, label: 'Nama Peserta Didik (Lengkap)', nilai: data.nama },
    { nomor: 2, label: 'Nomor Induk Siswa Nasional', nilai: data.nisn },
    { nomor: 3, label: 'Tempat Tanggal lahir', nilai: data.tempatTanggalLahir },
    { nomor: 4, label: 'Jenis Kelamin', nilai: data.jenisKelamin },
    { nomor: 5, label: 'Agama', nilai: data.agama },
    { nomor: 6, label: 'Status dalam keluarga', nilai: data.statusDalamKeluarga },
    { nomor: 7, label: 'Anak ke', nilai: data.anakKe },
    { nomor: 8, label: 'Alamat Peserta Didik', nilai: data.alamat },
    { nomor: 9, label: 'Nomor Telepon Rumah', nilai: data.teleponRumah },
    { nomor: 10, label: 'Sekolah Asal', nilai: data.sekolahAsal },
    { nomor: 11, label: 'Diterima di sekolah ini' },
    { label: 'Di kelas', nilai: data.diterimaDiKelas, sub: true },
    { label: 'Pada tanggal', nilai: data.diterimaPadaTanggal, sub: true },
    { nomor: 12, label: 'Nama Orang Tua' },
    { label: 'a. Ayah', nilai: data.namaAyah, sub: true },
    { label: 'b. Ibu', nilai: data.namaIbu, sub: true },
    { nomor: 13, label: 'Alamat Orang Tua', nilai: data.alamatOrangTua },
    { nomor: 14, label: 'Nomor Telepon Rumah', nilai: data.teleponOrangTua },
    { nomor: 15, label: 'Pekerjaan Orang Tua' },
    { label: 'a. Ayah', nilai: data.pekerjaanAyah, sub: true },
    { label: 'b. Ibu', nilai: data.pekerjaanIbu, sub: true },
    { nomor: 16, label: 'Nama Wali Peserta Didik', nilai: data.namaWali },
    { label: 'Alamat Wali Peserta Didik', nilai: data.alamatWali, sub: true },
    { label: 'Nomor Telepon Rumah', nilai: data.teleponWali, sub: true },
    { nomor: 17, label: 'Pekerjaan Wali Peserta Didik', nilai: data.pekerjaanWali },
  ];
}

type StaffRingkas = {
  name?: string | null;
  role?: string | null;
  position?: string | null;
  institution?: string | null;
  status?: string | null;
};

const lembagaCocok = (staff: StaffRingkas, tingkat: string): boolean => {
  const institusi = teks(staff.institution).toUpperCase();
  if (!institusi) return false;
  // TK dinaungi unit SD di Hijrah, jadi form kepala sekolahnya memakai SDITA.
  const target = tingkat.toUpperCase().includes('TK') ? 'SDITA' : tingkat.toUpperCase();
  return institusi === target || institusi.includes(target);
};

export function pilihNamaKepalaSekolah(staffList: StaffRingkas[] | null | undefined, tingkat?: string | null): string {
  const target = teks(tingkat);
  const calon = (staffList ?? []).filter(staff => {
    if (teks(staff.status).toLowerCase() === 'nonaktif') return false;
    const jabatan = `${teks(staff.role)} ${teks(staff.position)}`.toLowerCase();
    return jabatan.includes('kepala');
  });

  const cocokLembaga = target ? calon.filter(staff => lembagaCocok(staff, target)) : calon;
  const pilihan = cocokLembaga[0] ?? (target ? undefined : calon[0]);
  return teks(pilihan?.name);
}

export function namaBerkasKeteranganDiri(nama?: string | null): string {
  const bersih = teks(nama).replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return `Keterangan_Diri_${bersih || 'Peserta_Didik'}.pdf`;
}
