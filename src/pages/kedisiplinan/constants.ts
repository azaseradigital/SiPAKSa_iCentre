/**
 * Konstanta & label menu Kedisiplinan (Kurikulum Adab ET 2026 / RUMUZ).
 * Label mengikuti rubrik pembinaan internal — bukan peringkat moral.
 */

import { format, parseISO } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { toDateOnlyLocal } from '@/lib/utils';
import type {
  EvaluasiPendampinganStatus,
  FaseEvaluasi,
  JenisBukti,
  KategoriAkar,
  KeteladananIndikatorKey,
  KeteladananNilai,
  KeteladananSumber,
  MasterAdabData,
  ObservasiBantuan,
  ObservasiStatus,
  RumpunAdab,
} from '@/types/kedisiplinan';

export const todayLocal = (): string => toDateOnlyLocal(new Date());

export const currentPeriodLocal = (): string => todayLocal().slice(0, 7);

export function formatTanggal(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return format(parseISO(iso), 'd MMM yyyy', { locale: localeId });
  } catch {
    return iso;
  }
}

export function formatPeriodeLabel(periode: string | null | undefined): string {
  if (!periode) return '—';
  try {
    return format(parseISO(`${periode}-01`), 'MMMM yyyy', { locale: localeId });
  } catch {
    return periode;
  }
}

/** Rentang tanggal satu periode YYYY-MM → { mulai: 'YYYY-MM-01', selesai: 'YYYY-MM-DD' }. */
export function periodeRange(periode: string): { mulai: string; selesai: string } {
  const [y, m] = periode.split('-').map(Number);
  if (!y || !m) return { mulai: `${periode}-01`, selesai: `${periode}-01` };
  const akhir = new Date(y, m, 0).getDate();
  return { mulai: `${periode}-01`, selesai: `${periode}-${String(akhir).padStart(2, '0')}` };
}

export function pesanErrorKedisiplinan(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (/no such table/i.test(raw)) {
    return 'Tabel kedisiplinan belum tersedia di server. Hubungi admin untuk menerapkan pembaruan database.';
  }
  return raw || 'Coba lagi beberapa saat.';
}

// ── Rubrik observasi adab ───────────────────────────────────────────────────

export const OBS_STATUS_ORDER: ObservasiStatus[] = ['B0', 'B1', 'B2', 'B3', 'BT'];

export const OBS_STATUS_LABEL: Record<ObservasiStatus, string> = {
  B0: 'B0 — Belum tampak',
  B1: 'B1 — Dengan bantuan',
  B2: 'B2 — Mulai mandiri',
  B3: 'B3 — Mandiri & konsisten',
  BT: 'BT — Bukti belum cukup',
};

export const OBS_STATUS_SHORT: Record<ObservasiStatus, string> = {
  B0: 'B0',
  B1: 'B1',
  B2: 'B2',
  B3: 'B3',
  BT: 'BT',
};

/** Label tanpa awalan kode untuk opsi Select yang sudah menampilkan badge kode. */
export function labelOpsiStatusRubrik(status: ObservasiStatus): string {
  return OBS_STATUS_LABEL[status].replace(/^[A-Z0-9]+\s—\s/, '');
}

export const OBS_STATUS_DESKRIPSI: Record<ObservasiStatus, string> = {
  B0: 'Perilaku sasaran belum tampak saat kesempatan relevan tersedia.',
  B1: 'Mampu melakukan dengan contoh, bantuan, atau pengingat.',
  B2: 'Mulai melakukannya sendiri, tetapi belum stabil lintas kesempatan.',
  B3: 'Mandiri dan konsisten pada beberapa kesempatan nyata yang layak.',
  BT: 'Bukti pengamatan belum cukup, atau kesempatan jarang / tidak aman untuk diamati.',
};

export const OBS_STATUS_BADGE: Record<ObservasiStatus, string> = {
  B0: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300',
  B1: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  B2: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
  B3: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  BT: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300',
};

export const BANTUAN_LABEL: Record<ObservasiBantuan, string> = {
  mandiri: 'Mandiri',
  pengingat: 'Pengingat',
  bimbingan: 'Bimbingan',
};

export const BANTUAN_DESKRIPSI: Record<ObservasiBantuan, string> = {
  mandiri: 'Tanpa bantuan dari pengamat.',
  pengingat: 'Cukup diingatkan secara singkat.',
  bimbingan: 'Perlu contoh atau pendampingan langsung.',
};

export const JENIS_BUKTI_LABEL: Record<JenisBukti, string> = {
  kebiasaan: 'Kebiasaan',
  latihan: 'Latihan',
};

export const JENIS_BUKTI_DESKRIPSI: Record<JenisBukti, string> = {
  kebiasaan: 'Terjadi dalam rutinitas nyata sehari-hari.',
  latihan: 'Unjuk kemampuan awal — belum cukup sebagai dasar tunggal B3.',
};

export const RUMPUN_LABEL: Record<RumpunAdab, string> = {
  guru: 'Adab kepada Guru',
  petugas: 'Adab kepada Petugas',
  sesama_santri: 'Adab kepada Sesama Santri',
  tamu: 'Adab kepada Tamu',
  orang_tua: 'Adab kepada Orang Tua',
};

// ── Pendampingan santri ─────────────────────────────────────────────────────

export const KATEGORI_AKAR_ORDER: KategoriAkar[] = [
  'rindu_rumah', 'konflik_teman', 'tekanan_hafalan', 'kesehatan', 'keluarga', 'krisis_spiritual', 'lainnya',
];

export const KATEGORI_AKAR_LABEL: Record<KategoriAkar, string> = {
  rindu_rumah: 'Rindu rumah',
  konflik_teman: 'Konflik dengan teman',
  tekanan_hafalan: 'Tekanan hafalan',
  kesehatan: 'Kesehatan',
  keluarga: 'Keluarga',
  krisis_spiritual: 'Krisis spiritual',
  lainnya: 'Lainnya',
};

export const EVALUASI_PENDAMPINGAN_ORDER: EvaluasiPendampinganStatus[] = [
  'belum', 'membaik', 'stabil', 'memburuk',
];

export const EVALUASI_PENDAMPINGAN_LABEL: Record<EvaluasiPendampinganStatus, string> = {
  belum: 'Belum dievaluasi',
  membaik: 'Membaik',
  stabil: 'Stabil',
  memburuk: 'Memburuk',
};

export const EVALUASI_PENDAMPINGAN_BADGE: Record<EvaluasiPendampinganStatus, string> = {
  belum: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300',
  membaik: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  stabil: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
  memburuk: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
};

// ── Keteladanan guru (Uswah) ────────────────────────────────────────────────

export const KETELADANAN_INDIKATOR_ORDER: KeteladananIndikatorKey[] = [
  'hadir_lebih_awal', 'menyapa_santri', 'teladan_adab_prioritas', 'kesiapan_mengajar', 'tindak_lanjut_pembinaan',
];

export const KETELADANAN_INDIKATOR_LABEL: Record<KeteladananIndikatorKey, string> = {
  hadir_lebih_awal: 'Hadir lebih awal',
  menyapa_santri: 'Menyapa santri dengan nama',
  teladan_adab_prioritas: 'Meneladankan adab prioritas',
  kesiapan_mengajar: 'Kesiapan mengajar / mendampingi',
  tindak_lanjut_pembinaan: 'Tindak lanjut pembinaan santri',
};

export const KETELADANAN_INDIKATOR_CONTOH: Record<KeteladananIndikatorKey, string> = {
  hadir_lebih_awal: 'Sudah berada di tempat sekitar 10 menit sebelum kegiatan dimulai.',
  menyapa_santri: 'Menyapa santri dengan namanya, bukan sekadar anggukan.',
  teladan_adab_prioritas: 'Mencontohkan langsung adab prioritas yang sedang dibina periode ini.',
  kesiapan_mengajar: 'Materi, media, dan urutan kegiatan sudah siap sebelum masuk.',
  tindak_lanjut_pembinaan: 'Menindaklanjuti catatan pembinaan santri, bukan dibiarkan.',
};

export const KETELADANAN_NILAI_ORDER: KeteladananNilai[] = ['terlaksana', 'sebagian', 'belum'];

export const KETELADANAN_NILAI_LABEL: Record<KeteladananNilai, string> = {
  terlaksana: 'Terlaksana',
  sebagian: 'Sebagian',
  belum: 'Belum',
};

export const KETELADANAN_NILAI_BADGE: Record<KeteladananNilai, string> = {
  terlaksana: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  sebagian: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
  belum: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300',
};

export const KETELADANAN_SUMBER_ORDER: KeteladananSumber[] = ['pimpinan', 'koordinator', 'rekan', 'diri_sendiri'];

export const KETELADANAN_SUMBER_LABEL: Record<KeteladananSumber, string> = {
  pimpinan: 'Pimpinan',
  koordinator: 'Koordinator',
  rekan: 'Rekan sejawat',
  diri_sendiri: 'Penilaian diri sendiri',
};

export const KETELADANAN_SUMBER_DESKRIPSI: Record<KeteladananSumber, string> = {
  pimpinan: 'Pengamatan langsung dari pimpinan / kepala sekolah.',
  koordinator: 'Pengamatan dari koordinator bidang / kepengasuhan.',
  rekan: 'Pengamatan dari rekan sejawat.',
  diri_sendiri: 'Hanya untuk akun Anda sendiri.',
};

// ── Rekap disiplin guru ─────────────────────────────────────────────────────

export const TINDAKAN_TINGKAT_ORDER = [
  'pengingat', 'teguran_lisan', 'teguran_tertulis', 'pembinaan', 'sk',
] as const;

export const TINDAKAN_TINGKAT_LABEL: Record<string, string> = {
  pengingat: 'Pengingat',
  teguran_lisan: 'Teguran lisan',
  teguran_tertulis: 'Teguran tertulis',
  pembinaan: 'Pembinaan',
  sk: 'Surat keputusan',
};

export const LEMBAGA_SEMUA = 'SEMUA';
export const LEMBAGA_SEMUA_LABEL = 'Semua lembaga';

// ── Evaluasi 90 hari (TOOLS 4) ──────────────────────────────────────────────

export const EVALUASI_FASE_ORDER: FaseEvaluasi[] = [1, 2, 3];

export const EVALUASI_FASE_LABEL: Record<FaseEvaluasi, string> = {
  1: 'Fase 1 — Hari ke-30',
  2: 'Fase 2 — Hari ke-60',
  3: 'Fase 3 — Hari ke-90',
};

export const EVALUASI_FASE_NAMA: Record<FaseEvaluasi, string> = {
  1: 'Quick Wins',
  2: 'Penguatan Sistem',
  3: 'Budaya & Transformasi',
};

export const EVALUASI_FASE_FOKUS: Record<FaseEvaluasi, string> = {
  1: 'Sosialisasi adab prioritas, Buku Catatan Pendampingan mulai dipakai, guru merasa lebih ringan.',
  2: 'Target Hafalan Personal, Forum Curhat Guru, dan SOP Handling Complaint mulai berjalan.',
  3: 'Bobot adab pada kenaikan jilid/juz, Gerakan Guru Teladan, dan tren data kesantrian positif.',
};

export const EVALUASI_FASE_CONTOH_INDIKATOR: Record<FaseEvaluasi, string> = {
  1: 'Contoh: 1 Adab Prioritas disosialisasikan dan diingat minimal 80% santri.',
  2: 'Contoh: Target Hafalan Personal diterapkan di seluruh halaqah.',
  3: 'Contoh: Bobot adab dalam kenaikan jilid/juz minimal 20–30%.',
};

export const EVALUASI_FASE_CONTOH_TARGET: Record<FaseEvaluasi, string> = {
  1: 'Contoh: 80% santri menyebut adab prioritas; 50% guru halaqah mengisi buku pendampingan.',
  2: 'Contoh: Target hafalan personal terpasang; forum curhat guru terlaksana 1 kali.',
  3: 'Contoh: Bobot adab 20–30%; sedikitnya 3 guru teladan terpilih dan konsisten.',
};

export const EVALUASI_CAPAIAN_BADGE = {
  sudah:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
  belum:
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
} as const;

// ── Indikator master (flatten) ──────────────────────────────────────────────

export interface IndikatorRingkas {
  kode: string;
  adabKode: string;
  adabJudul: string;
  rumpun: RumpunAdab | '';
  rumpunLabel: string;
  indikator: string;
  program: string;
  evaluasi: string;
  tindakLanjut: string;
}

export function flattenIndikator(master: MasterAdabData | null | undefined): IndikatorRingkas[] {
  if (!master) return [];
  const list: IndikatorRingkas[] = [];
  for (const adab of master.adab) {
    for (const ind of adab.indikator) {
      if (!ind.isActive) continue;
      list.push({
        kode: ind.kode,
        adabKode: adab.kode,
        adabJudul: adab.judul,
        rumpun: adab.rumpun,
        rumpunLabel: adab.rumpunLabel || RUMPUN_LABEL[adab.rumpun] || adab.rumpun,
        indikator: ind.indikator,
        program: ind.program,
        evaluasi: ind.evaluasi,
        tindakLanjut: ind.tindakLanjut,
      });
    }
  }
  return list;
}

export function petaIndikator(list: IndikatorRingkas[]): Map<string, IndikatorRingkas> {
  const map = new Map<string, IndikatorRingkas>();
  for (const item of list) map.set(item.kode, item);
  return map;
}
