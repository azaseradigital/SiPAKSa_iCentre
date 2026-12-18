/**
 * Helper murni modul Panitia Kegiatan.
 * Tanpa dependensi React/DOM supaya bisa diuji lewat check script.
 */

import type {
  AbsensiRow,
  AbsensiStatus,
  AnggotaRow,
  JenisKelamin,
  KegiatanStatus,
  KonfirmasiStatus,
  PendaftaranRow,
  PendaftaranStatus,
  PesertaRow,
  SertifikatJenis,
  SertifikatStatus,
  TugasRow,
  TugasStatus,
} from '../types/kegiatanPanitia';
import { kodePanitiaBadge } from './kartuPesertaAnggota.ts';

export const KEGIATAN_STATUS_LABEL: Record<KegiatanStatus, string> = {
  persiapan: 'Persiapan',
  berjalan: 'Berjalan',
  selesai: 'Selesai',
  batal: 'Batal',
};

export const TUGAS_STATUS_LABEL: Record<TugasStatus, string> = {
  belum: 'Belum',
  proses: 'Proses',
  selesai: 'Selesai',
};

export const KONFIRMASI_LABEL: Record<KonfirmasiStatus, string> = {
  belum: 'Belum konfirmasi',
  hadir: 'Hadir',
  izin: 'Izin',
  tidak_hadir: 'Tidak hadir',
};

export const ABSENSI_LABEL: Record<AbsensiStatus, string> = {
  hadir: 'Hadir',
  izin: 'Izin',
  sakit: 'Sakit',
  alfa: 'Alfa',
};

export const SERTIFIKAT_JENIS_LABEL: Record<SertifikatJenis, string> = {
  peserta: 'Peserta',
  panitia: 'Panitia',
  narasumber: 'Narasumber',
};

export const SERTIFIKAT_STATUS_LABEL: Record<SertifikatStatus, string> = {
  draft: 'Draft',
  terbit: 'Terbit',
};

export const PENDAFTARAN_STATUS_LABEL: Record<PendaftaranStatus, string> = {
  baru: 'Baru',
  dikonfirmasi: 'Dikonfirmasi',
  ditolak: 'Ditolak',
};

export const JENIS_KELAMIN_LABEL: Record<JenisKelamin, string> = {
  ikhwan: 'Ikhwan',
  akhwat: 'Akhwat',
};

// ─── Tanggal (tanpa ketergantungan zona waktu mesin) ─────────────────────────

const HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

interface DateParts { year: number; month: number; day: number }

const parseIsoDate = (iso: string): DateParts | null => {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
};

const utcDate = (iso: string): Date | null => {
  const parts = parseIsoDate(iso);
  return parts ? new Date(Date.UTC(parts.year, parts.month - 1, parts.day)) : null;
};

const toIso = (date: Date): string => date.toISOString().slice(0, 10);

/** Tanggal hari ini (WIB) sebagai ISO `YYYY-MM-DD`. */
export const todayWibIso = (): string =>
  new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

/** "2026-12-14" → "Senin, 14 Desember 2026" */
export const formatTanggalId = (iso: string): string => {
  const parts = parseIsoDate(iso);
  const date = utcDate(iso);
  if (!parts || !date) return iso || '—';
  return `${HARI[date.getUTCDay()]}, ${parts.day} ${BULAN[parts.month - 1]} ${parts.year}`;
};

/** "2026-12-14" → "14 Des 2026" */
export const formatTanggalPendek = (iso: string): string => {
  const parts = parseIsoDate(iso);
  if (!parts) return iso || '—';
  return `${parts.day} ${BULAN[parts.month - 1].slice(0, 3)} ${parts.year}`;
};

/** "2026-12-13" + "2026-12-16" → "13–16 Desember 2026" */
export const formatRentangTanggal = (start: string, end: string): string => {
  const a = parseIsoDate(start);
  const b = parseIsoDate(end);
  if (!a || !b) return [start, end].filter(Boolean).join(' – ') || '—';
  if (a.year === b.year && a.month === b.month) {
    return a.day === b.day
      ? `${a.day} ${BULAN[a.month - 1]} ${a.year}`
      : `${a.day}–${b.day} ${BULAN[a.month - 1]} ${a.year}`;
  }
  if (a.year === b.year) {
    return `${a.day} ${BULAN[a.month - 1]} – ${b.day} ${BULAN[b.month - 1]} ${a.year}`;
  }
  return `${formatTanggalPendek(start)} – ${formatTanggalPendek(end)}`;
};

/** Daftar tanggal ISO inklusif dari rentang acara. */
export const tanggalDalamRentang = (start: string, end: string): string[] => {
  const from = utcDate(start);
  const to = utcDate(end);
  if (!from || !to || to < from) return [];
  const out: string[] = [];
  for (let cursor = from.getTime(); cursor <= to.getTime(); cursor += 86400000) {
    out.push(toIso(new Date(cursor)));
  }
  return out;
};

/** Selisih hari (0 untuk tanggal yang sama). */
export const selisihHari = (start: string, tanggal: string): number | null => {
  const a = utcDate(start);
  const b = utcDate(tanggal);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
};

/**
 * Tanggal yang dipakai tab Absensi: seluruh tanggal rundown di dalam rentang
 * acara. Bila rundown belum diisi, pakai rentang acara.
 */
export const daftarTanggalAbsensi = (
  rundownTanggal: string[],
  start: string,
  end: string,
): string[] => {
  const range = tanggalDalamRentang(start, end);
  const inRange = Array.from(new Set(rundownTanggal))
    .filter(tanggal => range.includes(tanggal))
    .sort();
  return inRange.length > 0 ? inRange : range;
};

type WaktuRundown = {
  waktu_mulai?: string;
  waktu_selesai?: string;
  urutan?: number;
  agenda?: string;
};

/** "08.00" / "8:05" → menit sejak tengah malam; null bila bukan jam. */
export const waktuKeMenit = (value?: string): number | null => {
  const match = /^\s*(\d{1,2})\s*[.:]\s*(\d{2})(?!\d)/.exec(value || '');
  if (!match) return null;
  const jam = Number(match[1]);
  const menit = Number(match[2]);
  if (jam > 23 || menit > 59) return null;
  return jam * 60 + menit;
};

/**
 * Urutkan agenda satu hari menurut jam mulai; bila seri pakai jam selesai
 * (agenda pendek lebih dulu), lalu urutan input. Agenda tanpa jam (mis.
 * "Pagi", "Siang") memakai urutan input agar tidak terselip di antara jam.
 */
export const urutkanRundownPerJam = <T extends WaktuRundown>(rows: T[]): T[] => {
  const urutan = (row: T) => (Number.isFinite(Number(row.urutan)) ? Number(row.urutan) : 0);
  return [...rows].sort((a, b) => {
    const mulaiA = waktuKeMenit(a.waktu_mulai);
    const mulaiB = waktuKeMenit(b.waktu_mulai);
    if (mulaiA !== null && mulaiB !== null) {
      if (mulaiA !== mulaiB) return mulaiA - mulaiB;
      const selesaiA = waktuKeMenit(a.waktu_selesai);
      const selesaiB = waktuKeMenit(b.waktu_selesai);
      if (selesaiA !== null && selesaiB !== null && selesaiA !== selesaiB) {
        return selesaiA - selesaiB;
      }
    } else if (mulaiA !== null) {
      return -1;
    } else if (mulaiB !== null) {
      return 1;
    }
    return urutan(a) - urutan(b) || String(a.agenda || '').localeCompare(String(b.agenda || ''), 'id');
  });
};

/** Kelompokkan rundown per tanggal (hari menaik, isi urut jam). */
export const kelompokkanRundown = <T extends { tanggal: string } & WaktuRundown>(
  rows: T[],
): { tanggal: string; items: T[] }[] => {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    if (!map.has(row.tanggal)) map.set(row.tanggal, []);
    map.get(row.tanggal)!.push(row);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tanggal, items]) => ({ tanggal, items: urutkanRundownPerJam(items) }));
};

// ─── Progres tugas ───────────────────────────────────────────────────────────

export interface ProgresTugas {
  total: number;
  selesai: number;
  proses: number;
  belum: number;
  persen: number;
  terlambat: number;
}

export const isTugasTerlambat = (
  tenggat: string,
  status: TugasStatus,
  today: string,
): boolean => Boolean(tenggat) && status !== 'selesai' && tenggat < today;

export const hitungProgresTugas = (
  tugas: Pick<TugasRow, 'status' | 'tenggat'>[],
  today: string,
): ProgresTugas => {
  const total = tugas.length;
  let selesai = 0;
  let proses = 0;
  let belum = 0;
  let terlambat = 0;

  for (const item of tugas) {
    if (item.status === 'selesai') selesai++;
    else if (item.status === 'proses') proses++;
    else belum++;
    if (isTugasTerlambat(item.tenggat, item.status, today)) terlambat++;
  }

  return {
    total,
    selesai,
    proses,
    belum,
    persen: total === 0 ? 0 : Math.round((selesai / total) * 100),
    terlambat,
  };
};

/** Kelompokkan tugas berdasarkan nama kelompok, urutan kelompok sesuai kemunculan. */
export const kelompokkanTugas = (tugas: TugasRow[]): { kelompok: string; items: TugasRow[] }[] => {
  const map = new Map<string, TugasRow[]>();
  for (const item of tugas) {
    const key = item.kelompok || 'Umum';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(item);
  }
  return Array.from(map.entries()).map(([kelompok, items]) => ({ kelompok, items }));
};

// ─── Kehadiran ───────────────────────────────────────────────────────────────

export type RekapKehadiran = Record<AbsensiStatus, number> & { total: number };

const rekapKosong = (): RekapKehadiran => ({ hadir: 0, izin: 0, sakit: 0, alfa: 0, total: 0 });

export const rekapKehadiran = (
  absensi: Pick<AbsensiRow, 'status'>[],
): RekapKehadiran => {
  const rekap = rekapKosong();
  for (const row of absensi) {
    if (row.status in rekap) rekap[row.status]++;
    rekap.total++;
  }
  return rekap;
};

export const rekapKehadiranPeserta = (
  absensi: Pick<AbsensiRow, 'peserta_id' | 'status'>[],
  pesertaId: string,
): RekapKehadiran => rekapKehadiran(absensi.filter(row => row.peserta_id === pesertaId));

export const rekapHarian = (
  absensi: Pick<AbsensiRow, 'tanggal' | 'status'>[],
  tanggal: string,
): RekapKehadiran => rekapKehadiran(absensi.filter(row => row.tanggal === tanggal));

export type ArahUrutNama = 'asc' | 'desc';

/** Urut nama sesuai abjad (abai huruf besar/kecil); nama sama mengikuti urutan simpan. */
export const urutkanPesertaPerNama = <T extends { nama: string; urutan?: number }>(
  peserta: readonly T[],
  arah: ArahUrutNama = 'asc',
): T[] => {
  const faktor = arah === 'desc' ? -1 : 1;
  return [...peserta].sort((a, b) => {
    const beda = String(a.nama ?? '').localeCompare(String(b.nama ?? ''), 'id', {
      sensitivity: 'base',
    });
    if (beda !== 0) return beda * faktor;
    return ((a.urutan ?? 0) - (b.urutan ?? 0)) * faktor;
  });
};

const KATA_PERAN_UMUM = /\b(koordinator|koordiantor|seksi|sie|sei)\b/gi;

/**
 * Nama kelompok dari teks peran: kata "koordinator"/"sie" (termasuk salah
 * eja "koordiantor"/"sei") dibuang dan angka di akhir dilebur, sehingga
 * koordinator dan anggota sie yang sama tampil berdekatan (Ruang 1–5 → Ruang,
 * MC Hari 2/3 → MC Hari).
 */
export const kelompokPeran = (peran: string): string => {
  const bersih = String(peran ?? '')
    .replace(KATA_PERAN_UMUM, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s+\d+$/, '')
    .trim();
  const nama = bersih || 'Panitia';
  return nama.charAt(0).toUpperCase() + nama.slice(1);
};

export interface KelompokAnggota<T> {
  kelompok: string;
  items: T[];
}

/**
 * Susunan kepanitiaan umum: Penanggung Jawab paling atas, lalu Ketua,
 * Wakil Ketua, Sekretaris, Bendahara, kemudian seksi-seksi. Urutan ini
 * dipakai agar tampilan tidak bergantung pada urutan simpan data server.
 */
const URUTAN_KELOMPOK_UMUM: readonly RegExp[] = [
  /^penanggung jawab\b/i,
  /^ketua\b/i,
  /^wakil ketua\b/i,
  /^sekretaris\b/i,
  /^bendahara\b/i,
  /^acara\b/i,
  /^(cs|humas)\b/i,
  /^konsumsi\b/i,
  /^perlengkapan\b/i,
  /^tran(s)?portasi\b/i,
  /^dokumentasi\b/i,
  /^(panitia )?absensi\b/i,
  /^(khidmat|hidmat)\b/i,
  /^ruang\b/i,
];

/** Posisi kelompok pada susunan umum; kelompok lain (mis. "Panitia") di akhir. */
const prioritasKelompok = (kelompok: string): number => {
  const posisi = URUTAN_KELOMPOK_UMUM.findIndex(pola => pola.test(kelompok));
  return posisi === -1 ? URUTAN_KELOMPOK_UMUM.length : posisi;
};

/**
 * Kelompokkan panitia per peran/sie. Urutan kelompok mengikuti susunan
 * kepanitiaan umum (lihat `URUTAN_KELOMPOK_UMUM`); kelompok yang tidak
 * dikenal tetap mengikuti kemunculan pertama pada data server. Di dalam
 * kelompok nama diurutkan A–Z.
 */
export const kelompokkanAnggota = <T extends { nama: string; peran?: string; urutan?: number }>(
  anggota: readonly T[],
): KelompokAnggota<T>[] => {
  const peta = new Map<string, T[]>();
  for (const row of anggota) {
    const kunci = kelompokPeran(row.peran || '');
    const daftar = peta.get(kunci);
    if (daftar) daftar.push(row);
    else peta.set(kunci, [row]);
  }
  return [...peta.entries()]
    .map(([kelompok, items]) => ({
      kelompok,
      items: urutkanPesertaPerNama(items),
    }))
    .sort((a, b) => prioritasKelompok(a.kelompok) - prioritasKelompok(b.kelompok));
};

// ─── Sesi absensi ────────────────────────────────────────────────────────────

export type AbsensiSesi = 'pagi' | 'siang' | 'pulang';

export interface DefinisiSesi {
  id: AbsensiSesi;
  label: string;
  jendela: string;
  kolom: 'jam_pagi' | 'jam_siang' | 'jam_pulang';
}

export const ABSENSI_SESI: readonly DefinisiSesi[] = [
  { id: 'pagi', label: 'Masuk pagi', jendela: 'Sebelum 13.00', kolom: 'jam_pagi' },
  { id: 'siang', label: 'Masuk siang', jendela: '13.00 – 16.59', kolom: 'jam_siang' },
  { id: 'pulang', label: 'Pulang', jendela: 'Mulai 17.00', kolom: 'jam_pulang' },
];

export const labelSesi = (sesi: AbsensiSesi): string =>
  ABSENSI_SESI.find(item => item.id === sesi)?.label || '';

/** Sesi bawaan mengikuti jam WIB: <13.00 pagi, 13.00–16.59 siang, ≥17.00 pulang. */
export const sesiDariJamWib = (jam: string): AbsensiSesi => {
  const cocok = /^(\d{2}):(\d{2})$/.exec(String(jam ?? '').trim());
  const menit = cocok ? Number(cocok[1]) * 60 + Number(cocok[2]) : 0;
  if (menit >= 17 * 60) return 'pulang';
  if (menit >= 13 * 60) return 'siang';
  return 'pagi';
};

type BarisSesi = Pick<AbsensiRow, 'jam_pagi' | 'jam_siang' | 'jam_pulang'>;

/** Jam WIB yang tercatat pada satu sesi; kosong bila belum dipindai. */
export const jamSesi = (row: BarisSesi | null | undefined, sesi: AbsensiSesi): string => {
  const kolom = ABSENSI_SESI.find(item => item.id === sesi)?.kolom;
  if (!kolom) return '';
  return String(row?.[kolom] ?? '');
};

/** Jumlah peserta yang sudah tercatat pada sesi dan tanggal tertentu. */
export const hitungTercatatSesi = (
  absensi: (BarisSesi & Pick<AbsensiRow, 'tanggal'>)[],
  tanggal: string,
  sesi: AbsensiSesi,
): number =>
  absensi.filter(row => row.tanggal === tanggal && jamSesi(row, sesi)).length;

/**
 * Peserta yang belum punya jam pada sesi terpilih. Baris izin/sakit/alfa
 * dikecualikan agar "tandai hadir" tidak menimpa keterangan yang sah.
 */
export const pesertaBelumSesi = <T extends { id: string }>(
  peserta: T[],
  absensi: (BarisSesi & Pick<AbsensiRow, 'peserta_id' | 'tanggal' | 'status'>)[],
  tanggal: string,
  sesi: AbsensiSesi,
): T[] => {
  const baris = new Map(
    absensi.filter(row => row.tanggal === tanggal).map(row => [row.peserta_id, row]),
  );
  return peserta.filter(item => {
    const row = baris.get(item.id);
    if (row && row.status !== 'hadir') return false;
    return !jamSesi(row, sesi);
  });
};

/** Filter daftar absensi: semua, sesi terpilih, atau status harian. */
export type FilterAbsensi = 'semua' | 'tercatat' | 'belum' | 'izin' | 'sakit' | 'alfa';

/**
 * Saring peserta daftar absensi sesuai filter aktif. `tercatat`/`belum`
 * mengikuti sesi terpilih; izin/sakit/alfa mengikuti status harian. Urutan
 * masukan dipertahankan.
 */
export const saringAbsensiHarian = <T extends { id: string }>(
  peserta: readonly T[],
  absensi: (BarisSesi & Pick<AbsensiRow, 'peserta_id' | 'tanggal' | 'status'>)[],
  tanggal: string,
  sesi: AbsensiSesi,
  filter: FilterAbsensi,
): T[] => {
  if (filter === 'semua') return [...peserta];
  if (filter === 'belum') {
    const belum = new Set(pesertaBelumSesi([...peserta], absensi, tanggal, sesi).map(row => row.id));
    return peserta.filter(row => belum.has(row.id));
  }
  const baris = new Map(
    absensi.filter(row => row.tanggal === tanggal).map(row => [row.peserta_id, row]),
  );
  if (filter === 'tercatat') {
    return peserta.filter(row => Boolean(jamSesi(baris.get(row.id), sesi)));
  }
  return peserta.filter(row => baris.get(row.id)?.status === filter);
};

export const rekapKonfirmasi = (
  peserta: { status_konfirmasi: KonfirmasiStatus }[],
): Record<KonfirmasiStatus, number> & { total: number } => {
  const rekap = { belum: 0, hadir: 0, izin: 0, tidak_hadir: 0, total: peserta.length };
  for (const row of peserta) rekap[row.status_konfirmasi]++;
  return rekap;
};

export interface RekapJenisKelaminPeserta {
  akhwat: number;
  ikhwan: number;
  tanpaData: number;
}

/** Jenis kelamin hanya ada di baris pendaftaran; peta per ID peserta. */
export const petaJenisKelaminPeserta = (
  pendaftaran: Pick<PendaftaranRow, 'peserta_id' | 'jenis_kelamin'>[],
): Map<string, JenisKelamin> => {
  const peta = new Map<string, JenisKelamin>();
  for (const row of pendaftaran) {
    const pesertaId = (row.peserta_id || '').trim();
    if (pesertaId && !peta.has(pesertaId)) peta.set(pesertaId, row.jenis_kelamin);
  }
  return peta;
};

export const rekapJenisKelaminPeserta = (
  peserta: Pick<PesertaRow, 'id'>[],
  pendaftaran: Pick<PendaftaranRow, 'peserta_id' | 'jenis_kelamin'>[],
): RekapJenisKelaminPeserta => {
  const peta = petaJenisKelaminPeserta(pendaftaran);
  const rekap: RekapJenisKelaminPeserta = { akhwat: 0, ikhwan: 0, tanpaData: 0 };
  for (const row of peserta) {
    const jenis = peta.get(row.id);
    if (jenis === 'akhwat') rekap.akhwat++;
    else if (jenis === 'ikhwan') rekap.ikhwan++;
    else rekap.tanpaData++;
  }
  return rekap;
};

// ─── Sertifikat ──────────────────────────────────────────────────────────────

/** "WKP", "2026", 1 → "WKP/2026/001" */
export const nomorSertifikat = (kode: string, tahun: string, urutan: number): string => {
  const prefix = (kode || 'SERT').toUpperCase();
  return `${prefix}/${tahun}/${String(Math.max(1, urutan)).padStart(3, '0')}`;
};

// ─── Pendaftaran publik ──────────────────────────────────────────────────────

/**
 * Samakan dengan aturan Worker: hanya digit, awalan 62 → 0, 9–15 digit.
 * Mengembalikan '' bila tidak valid supaya pemanggil bisa menampilkan pesan.
 */
export const normalisasiKontak = (value: string): string => {
  let digits = String(value ?? '').replace(/\D/g, '');
  if (digits.startsWith('62')) digits = `0${digits.slice(2)}`;
  return /^0\d{8,14}$/.test(digits) ? digits : '';
};

// ─── Absensi QR ─────────────────────────────────────────────────────────────

// Proyek ini memakai strictNullChecks=false, jadi narrowing union lewat flag
// `ok` tidak terjadi; kedua cabang mendeklarasikan properti opsional agar
// pemanggil bisa membaca `peserta`/`alasan` tanpa cast.
export type HasilCocokPeserta<T> =
  | { ok: true; peserta: T; alasan?: undefined }
  | { ok: false; alasan: 'kosong' | 'tidak_ditemukan' | 'ganda'; peserta?: undefined };

/**
 * Cocokkan hasil pindai QR atau input manual ke satu peserta acara.
 * Urutan: id peserta (isi QR kartu) → kode pendaftaran → nama persis.
 */
export const cariPesertaScan = <T extends { id: string; nama: string }>(
  input: string,
  peserta: T[],
  pendaftaran: Pick<PendaftaranRow, 'kode' | 'peserta_id'>[],
): HasilCocokPeserta<T> => {
  const teks = String(input ?? '').trim();
  if (!teks) return { ok: false, alasan: 'kosong' };

  const byId = peserta.find(row => row.id === teks);
  if (byId) return { ok: true, peserta: byId };

  const kode = teks.toUpperCase();
  const daftar = pendaftaran.find(row => row.kode.toUpperCase() === kode && row.peserta_id);
  const byKode = daftar ? peserta.find(row => row.id === daftar.peserta_id) : undefined;
  if (byKode) return { ok: true, peserta: byKode };

  const nama = teks.toLowerCase();
  const byNama = peserta.filter(row => row.nama.trim().toLowerCase() === nama);
  if (byNama.length === 1) return { ok: true, peserta: byNama[0] };
  if (byNama.length > 1) return { ok: false, alasan: 'ganda' };
  return { ok: false, alasan: 'tidak_ditemukan' };
};

// ─── Kartu peserta + kartu panitia ──────────────────────────────────────────

/**
 * QR kartu peserta berisi `psrt_...`, sedangkan QR kartu panitia berisi
 * `pnt_...` dan teks cetaknya `PNT-XXXXXXXX`. Panitia yang tertaut ke peserta
 * dicatat atas nama peserta itu; panitia tanpa tautan tetap dikenali agar
 * petugas tidak melihat "tidak dikenal", tetapi tidak punya baris absensi.
 */
export type HasilCocokKartu<T, A> =
  | { ok: true; jenis: 'peserta'; peserta: T; alasan?: undefined; anggota?: undefined }
  | { ok: true; jenis: 'panitia'; peserta: T; alasan?: undefined; anggota: A }
  | { ok: false; jenis?: undefined; alasan: 'kosong' | 'tidak_ditemukan' | 'ganda'; peserta?: undefined; anggota?: undefined }
  | { ok: false; jenis?: undefined; alasan: 'panitia_tanpa_tautan'; peserta?: undefined; anggota: A };

const cariAnggotaScan = <A extends { id: string; nama: string }>(
  teks: string,
  anggota: readonly A[],
): A | 'ganda' | undefined => {
  const byId = anggota.find(row => row.id === teks);
  if (byId) return byId;

  const kode = teks.toUpperCase();
  const byKode = anggota.filter(row => kodePanitiaBadge(row.id).toUpperCase() === kode);
  if (byKode.length === 1) return byKode[0];
  if (byKode.length > 1) return 'ganda';

  const nama = teks.toLowerCase();
  const byNama = anggota.filter(row => row.nama.trim().toLowerCase() === nama);
  if (byNama.length === 1) return byNama[0];
  if (byNama.length > 1) return 'ganda';
  return undefined;
};

export const cariKartuScan = <
  T extends { id: string; nama: string },
  A extends { id: string; nama: string; peserta_id?: string },
>(
  input: string,
  peserta: T[],
  pendaftaran: Pick<PendaftaranRow, 'kode' | 'peserta_id'>[],
  anggota: readonly A[],
): HasilCocokKartu<T, A> => {
  const teks = String(input ?? '').trim();
  if (!teks) return { ok: false, alasan: 'kosong' };

  const pesertaCocok = cariPesertaScan(teks, peserta, pendaftaran);
  if (pesertaCocok.ok) return { ok: true, jenis: 'peserta', peserta: pesertaCocok.peserta };
  if (pesertaCocok.alasan === 'ganda') return { ok: false, alasan: 'ganda' };

  const panitia = cariAnggotaScan(teks, anggota);
  if (panitia === 'ganda') return { ok: false, alasan: 'ganda' };
  if (!panitia) return { ok: false, alasan: 'tidak_ditemukan' };

  const pesertaId = String(panitia.peserta_id ?? '').trim();
  const tertaut = pesertaId ? peserta.find(row => row.id === pesertaId) : undefined;
  if (tertaut) return { ok: true, jenis: 'panitia', peserta: tertaut, anggota: panitia };
  return { ok: false, alasan: 'panitia_tanpa_tautan', anggota: panitia };
};

export const rekapPendaftaran = (
  pendaftaran: Pick<PendaftaranRow, 'status' | 'peserta_id'>[],
): Record<PendaftaranStatus, number> & { total: number; sudahPeserta: number } => {
  const rekap = { baru: 0, dikonfirmasi: 0, ditolak: 0, total: pendaftaran.length, sudahPeserta: 0 };
  for (const row of pendaftaran) {
    rekap[row.status]++;
    if (row.peserta_id) rekap.sudahPeserta++;
  }
  return rekap;
};

const normalisasiTeks = (value: string): string =>
  String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Petakan pendaftar yang kemungkinan orang yang sama: nama sama dan minimal
 * satu penanda lain sama (email, nomor WhatsApp, atau instansi). Hanya untuk
 * penanda panitia — tidak memblokir, karena nama kembar bisa sah.
 * Nilai peta = daftar kode pendaftar lain yang mirip.
 */
export const cariKemungkinanDuplikat = (
  pendaftaran: Pick<PendaftaranRow, 'id' | 'kode' | 'nama' | 'asal_instansi' | 'kontak' | 'email'>[],
): Map<string, string[]> => {
  const hasil = new Map<string, string[]>();
  const tandai = (id: string, kode: string) => {
    hasil.set(id, [...(hasil.get(id) || []), kode]);
  };

  for (let i = 0; i < pendaftaran.length; i++) {
    for (let j = i + 1; j < pendaftaran.length; j++) {
      const a = pendaftaran[i];
      const b = pendaftaran[j];
      const namaSama = normalisasiTeks(a.nama) !== '' && normalisasiTeks(a.nama) === normalisasiTeks(b.nama);
      if (!namaSama) continue;
      const emailSama = normalisasiTeks(a.email) !== '' && normalisasiTeks(a.email) === normalisasiTeks(b.email);
      const kontakSama = normalisasiKontak(a.kontak) !== '' && normalisasiKontak(a.kontak) === normalisasiKontak(b.kontak);
      const instansiSama = normalisasiTeks(a.asal_instansi) !== ''
        && normalisasiTeks(a.asal_instansi) === normalisasiTeks(b.asal_instansi);
      if (!emailSama && !kontakSama && !instansiSama) continue;
      tandai(a.id, b.kode);
      tandai(b.id, a.kode);
    }
  }
  return hasil;
};

// ─── Direktori anggota (panitia + peserta) ──────────────────────────────────

export type JenisAnggota = 'panitia' | 'peserta';
export type FilterAnggota = 'semua' | JenisAnggota;

export interface AnggotaDirektori {
  key: string;
  nama: string;
  jenis: JenisAnggota;
  peran: string;
  lembaga: string;
  unit: string;
  kontak: string;
  status_konfirmasi?: KonfirmasiStatus;
  /** Untuk baris panitia: peserta yang ditautkan (orang yang sama). */
  peserta_id?: string;
}

/**
 * Gabungkan panitia dan peserta menjadi satu daftar bacaan. Urutan mengikuti
 * data server: panitia lebih dulu, lalu peserta.
 */
export const gabungAnggotaKegiatan = (
  anggota: Pick<AnggotaRow, 'id' | 'nama' | 'peran' | 'lembaga' | 'user_email' | 'peserta_id'>[],
  peserta: Pick<PesertaRow, 'id' | 'nama' | 'lembaga' | 'unit' | 'kontak' | 'status_konfirmasi'>[],
): AnggotaDirektori[] => [
  ...anggota.map(row => ({
    key: `panitia:${row.id}`,
    nama: row.nama,
    jenis: 'panitia' as const,
    peran: row.peran || '',
    lembaga: row.lembaga || '',
    unit: '',
    kontak: row.user_email || '',
    peserta_id: row.peserta_id || '',
  })),
  ...peserta.map(row => ({
    key: `peserta:${row.id}`,
    nama: row.nama,
    jenis: 'peserta' as const,
    peran: '',
    lembaga: row.lembaga || '',
    unit: row.unit || '',
    kontak: row.kontak || '',
    status_konfirmasi: row.status_konfirmasi,
  })),
];

export const saringAnggota = (
  rows: readonly AnggotaDirektori[],
  filter: FilterAnggota,
  query: string,
): AnggotaDirektori[] => {
  const needle = String(query ?? '').trim().toLowerCase();
  return rows.filter(row => {
    if (filter !== 'semua' && row.jenis !== filter) return false;
    if (!needle) return true;
    return [row.nama, row.peran, row.lembaga, row.unit, row.kontak]
      .some(value => (value || '').toLowerCase().includes(needle));
  });
};

export const rekapAnggota = (
  rows: readonly AnggotaDirektori[],
): Record<JenisAnggota, number> & { total: number } => {
  const rekap = { total: rows.length, panitia: 0, peserta: 0 };
  for (const row of rows) rekap[row.jenis]++;
  return rekap;
};

export interface IsianPanitiaDariPeserta {
  peran?: string;
  /** Bila tidak diisi, memakai lembaga peserta. */
  lembaga?: string;
  urutan: number;
}

/**
 * Payload anggota baru dari baris peserta yang sudah ada, sekaligus menautkan
 * `peserta_id` supaya kartu dan sertifikat mengikuti satu orang.
 */
export const payloadPanitiaDariPeserta = (
  peserta: Pick<PesertaRow, 'id' | 'nama' | 'lembaga'>,
  isian: IsianPanitiaDariPeserta,
) => ({
  nama: peserta.nama.trim(),
  peran: (isian.peran ?? '').trim(),
  lembaga: (isian.lembaga ?? peserta.lembaga ?? '').trim(),
  user_uid: '',
  user_email: '',
  peserta_id: peserta.id,
  urutan: isian.urutan,
});
