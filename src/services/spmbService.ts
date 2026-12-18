import { getAuth } from 'firebase/auth';
import { isValidIdSantri, normalizeIdSantriFormat } from '@/utils/idSantriGenerator';

export interface SpmbStudent {
  id: string;
  noTes: string;
  lembaga: 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA' | string;
  lembagaName?: string;
  kelulusan?: 'LULUS' | 'TIDAK LULUS' | 'CADANGAN' | 'BELUM DIUJI' | string;
  status?: string;
  penguji?: string;
  createdAt?: string;
  mathCorrect?: number;
  hafalanBenar?: number;
  nilaiAkhir?: number;
  catatanPenguji?: string;
  riwayatPenyakit?: string;
  pekerjaanOrangTua?: string;
  // Jadwal tes
  jadwalId?: string | null;
  konfirmasiHadir?: 'YA' | 'TIDAK' | null;
  konfirmasiAt?: string | null;
  waSentAt?: string | null;
  /** WA pengumuman hasil seleksi (bukan jadwal tes) — lihat migrasi D1 055. */
  waSentKelulusanAt?: string | null;
  /** Surat Keterangan sudah diserahkan ke ortu/wali — lihat migrasi D1 065. */
  suratSentAt?: string | null;
  data: {
    namaSiswa: string;
    jenisKelamin?: 'Laki-laki' | 'Perempuan' | 'L' | 'P' | string;
    tempatLahir?: string;
    tanggalLahir?: string;
    nik?: string;
    namaOrangTua?: string;
    kontakOrtu?: string;
    asrama?: 'ASRAMA' | 'NON ASRAMA' | 'Asrama' | 'Non Asrama' | string;
    alumni?: 'YA' | 'TIDAK' | string;
    sekolahAsal?: string;
    alamat?: string;
    tanggalTes?: string;
    jamTes?: string;
    unitId?: string;
    unitName?: string;
    /** Huruf yang dijawab peserta per soal matematika: { [idSoal]: 'A'|'B'|'C'|'D' } */
    mathJawaban?: Record<string, string>;
    /** Penguji memberi kesempatan ulang (setor hafalan/koreksi) — hasil belum ditetapkan. */
    masaPerbaikanAt?: string | null;
    petugas?: string;
    hijrahSyncedAt?: string;
    hijrahMilestone?: string;
    /** ID Santri terbitan Hijrah (YY.KK.NNN) untuk calon SPMB. */
    idSantri?: string;
  };
  penilaianAnak?: Record<string, number>;
  penilaianOrtu?: Record<string, number>;
}

// ── Kriteria penilaian per lembaga (sesuai referensi SPMB) ──────────────────
export const KRITERIA_ANAK_SD = [
  'Bangun Pagi',
  'Sholat Lima Waktu',
  "Iqra (menyimak bacaan Iqra)",
  'Pengenalan huruf Hijaiyah',
  'Jumlah Hafalan',
  'Penilaian Bacaan hafalan',
  'Penilaian Tajwid hafalan',
  "Bersedia Menghafal Al Qur'an Setiap Hari",
  'Pengenalan abjad dan angka',
  'Kemampuan Membaca',
  'Kemampuan Menulis',
  'Kemampuan Berhitung',
  'Meninggalkan HP Game, Musik, Nonton Film',
];

export const KRITERIA_ORTU_SD = [
  'Penampilan orang tua',
  'Sikap orang tua jika anak tidak sholat 5 waktu',
  'Tipe anak (cari Info dari orang tua)',
  'Kajian yang diikuti orang tua',
  'Kesanggupan orang tua mengikuti kajian dan Program Tahsin Wali Santri',
  'Alasan memilih sekolah di At Tauhid',
  'Pernyataan sanggup sekolah meski kurikulumnya berat',
  'Komitmen melarang anak menonton tayangan tidak mendidik',
  'Prestasi yang diraih di Sekolah',
  'Cara orang tua agar anak bisa menghafal',
  'Kesanggupan membimbing anak menghafal di rumah',
  'Kesanggupan melunasi uang pangkal',
  'Kesanggupan membayar biaya tambahan kegiatan',
  'Kesanggupan melunasi biaya daftar ulang',
  'Sikap terhadap uang pangkal tidak bisa dikembalikan',
  'Kesanggupan mentaati semua aturan sekolah',
  'Penilaian terhadap Anak',
  'Penilaian terhadap orang tua',
  'Peraturan kredit poin',
];

export const KRITERIA_ANAK_SMP = [
  'Bangun Pagi',
  'Sholat Lima Waktu',
  "Rutinitas Baca Al Qur'an",
  "Kemampuan Baca Al Qur'an | TES BACA QUR'AN",
  'Jumlah Hafalan',
  'Nilai Tugas Hafalan',
  'Nilai Tajwid',
  "Bersedia Menghafal Al Qur'an sesuai target Setiap hari",
  'Bersedia diberi sanksi jika tidak menghafal',
  'Kegiatan di rumah setelah isya dan Setelah subuh',
  'Alasan memilih sekolah di At Tauhid',
  'Komitmen tidak memiliki HP dan Media sosial secara pribadi. media sosial harus dihapus - syarat kelulusan',
  'Komitmen untuk menaati semua aturan pondok',
  'Prestasi yang pernah diraih',
  'Kesiapan Calon santri untuk Asrama (Bangun sebelum jam 4-makan-teman beragam sifat-mandi-cuci)',
  'Alasan Non Asrama / Asrama (Asrama tidak boleh Non Asrama (Pilihan : Asrama / Pindah sekolah)',
  'Alasan Non Asrama : Bersedia dibimbing di rumah (Asrama Kegiatan : Subuh - Maghrib)',
  'Catatan Calon cadangan',
];

export const KRITERIA_ORTU_SMP = [
  'Penampilan orang tua',
  'Sikap orang tua jika anak tidak sholat 5 waktu',
  'Tipe anak (cari Info dari orang tua)',
  'Kajian yang diikuti orang tua',
  'Kesanggupan mengikuti kajian dan Program Tahsin Wali Santri',
  'Alasan memilih sekolah di At Tauhid',
  'Pernyataan sanggup sekolah meski kurikulumnya berat',
  'Komitmen tidak memberikan HP kepada anak',
  'Cara orang tua agar anak bisa menghafal',
  'Komitmen membantu membimbing anak menghafal di rumah',
  'Kesanggupan melunasi uang pangkal',
  'Kesanggupan membayar biaya tambahan kegiatan',
  'Kesanggupan melunasi biaya daftar ulang Rp. 600.000',
  'Sikap terhadap uang pangkal tidak bisa dikembalikan',
  'Kesanggupan mentaati semua aturan sekolah',
  'Sikap terhadap Peraturan kredit poin',
  'Sikap terhadap SPP paling lambat tgl 10',
  'Penilaian terhadap Anak',
  'Penilaian terhadap orang tua',
];

export const KRITERIA_ANAK_SMA = [
  'Bangun Pagi',
  'Sholat Lima Waktu',
  "Rutinitas Baca Al Qur'an",
  "Kemampuan Baca Al Qur'an | TES BACA QUR'AN",
  'Jumlah Hafalan',
  'Nilai Tugas Hafalan',
  'Nilai Tajwid',
  "Bersedia Menghafal Al Qur'an sesuai target Setiap hari",
  'Kegiatan di rumah setelah isya dan Setelah subuh',
  'Alasan memilih sekolah di At Tauhid',
  'Komitmen Tidak Menonton Tayangan Tidak Mendidik',
  'Komitmen untuk menaati semua aturan pondok',
  'Prestasi yang pernah diraih',
];

export const KRITERIA_ORTU_SMA = [
  'Penampilan orang tua',
  'Sikap orang tua jika anak tidak sholat 5 waktu',
  'Tipe anak (cari Info dari orang tua)',
  'Kajian yang diikuti orang tua',
  'Kesanggupan mengikuti kajian dan Program Tahsin Wali Santri',
  'Alasan memilih sekolah di At Tauhid',
  'Pernyataan sanggup sekolah meski kurikulumnya berat',
  'Komitmen tidak memberikan HP kepada anak',
  'Cara orang tua agar anak bisa menghafal',
  'Komitmen membantu membimbing anak menghafal di rumah',
  'Kesanggupan melunasi uang pangkal',
  'Kesanggupan membayar biaya tambahan kegiatan',
  'Kesanggupan melunasi biaya daftar ulang Rp. 600.000',
  'Sikap terhadap uang pangkal tidak bisa dikembalikan',
  'Kesanggupan mentaati semua aturan sekolah',
  'Sikap terhadap Peraturan kredit poin',
  'Sikap terhadap SPP paling lambat tgl 10',
  'Sikap terhadap Peraturan Pengabdian santri',
  'Sikap terhadap Ijazah pondok diberikan setelah 1 tahun',
  'Penilaian terhadap Anak',
  'Penilaian terhadap orang tua',
];

export const KRITERIA_ANAK_MTA = [
  'Bangun Pagi',
  'Sholat Lima Waktu',
  "Rutinitas Baca Al Qur'an",
  "Kemampuan Baca Al Qur'an | TES BACA QUR'AN",
  'Jumlah Hafalan',
  'Nilai Tugas Hafalan',
  'Nilai Tajwid',
  "Bersedia Menghafal Al Qur'an sesuai target Setiap hari",
  'Kegiatan di rumah setelah isya dan Setelah subuh',
  'Alasan memilih MTA At Tauhid',
  'Komitmen Tidak Menonton Tayangan Tidak Mendidik',
  'Komitmen untuk menaati semua aturan pondok',
  'Prestasi yang pernah diraih',
];

export const KRITERIA_ORTU_MTA = [
  'Penampilan orang tua',
  'Sikap orang tua jika anak tidak sholat 5 waktu',
  'Tipe anak (cari Info dari orang tua)',
  'Kajian yang diikuti orang tua',
  'Kesanggupan mengikuti kajian dan Program Tahsin Wali Santri',
  'Alasan memilih MTA At Tauhid',
  'Pernyataan sanggup sekolah meski kurikulumnya berat',
  'Komitmen tidak memberikan HP kepada anak',
  'Cara orang tua agar anak bisa menghafal',
  'Komitmen membantu membimbing anak menghafal di rumah',
  'Kesanggupan melunasi uang pangkal',
  'Kesanggupan membayar biaya tambahan kegiatan',
  'Kesanggupan melunasi biaya daftar ulang Rp. 600.000',
  'Sikap terhadap uang pangkal tidak bisa dikembalikan',
  'Kesanggupan mentaati semua aturan sekolah',
  'Sikap terhadap Peraturan kredit poin',
  'Sikap terhadap SPP paling lambat tgl 10',
  'Sikap terhadap Peraturan Pengabdian santri',
  'Sikap terhadap Ijazah pondok diberikan setelah 1 tahun',
  'Penilaian terhadap Anak',
  'Penilaian terhadap orang tua',
];

/** TK (TKTA) berdiri sendiri sejak 2026-10-19: wawancara 6 butir, tanpa tes tulis.
 *  Nama di bawah adalah KUNCI jawaban penguji (`penilaian_anak_json`), jadi perubahan
 *  teks = jawaban lama tidak lagi terbaca. Teks kriteria per poin ada di
 *  `spmbTestConfigService.RUBRIK_TK_PENILAIAN` dan harus memakai nama yang sama. */
export const KRITERIA_ANAK_TK = [
  'Berapa umur Ananda Sholih/Sholihah?',
  'Bagaimana tipe Ananda Sholih/Sholihah di rumah?',
  'Apakah Ananda termasuk anak berkebutuhan khusus?',
  'Apakah Ananda Sholih/Sholihah suka bermain HP?',
  'Apakah Ananda Sholih/Sholihah sholat berjamaah di Masjid bersama orang tua?',
];

export const KRITERIA_ORTU_TK = [
  "Apakah orang tua mengajarkan Iqro' di rumah?",
];

/** Ambil daftar kriteria sesuai lembaga */
export function getKriteriaByLembaga(lembaga: string): { anak: string[]; ortu: string[] } {
  switch (lembaga) {
    case 'TKTA':   return { anak: KRITERIA_ANAK_TK,  ortu: KRITERIA_ORTU_TK  };
    case 'SDITA':  return { anak: KRITERIA_ANAK_SD,  ortu: KRITERIA_ORTU_SD  };
    case 'SMPITA': return { anak: KRITERIA_ANAK_SMP, ortu: KRITERIA_ORTU_SMP };
    case 'SMAITA': return { anak: KRITERIA_ANAK_SMA, ortu: KRITERIA_ORTU_SMA };
    case 'MTA':    return { anak: KRITERIA_ANAK_MTA, ortu: KRITERIA_ORTU_MTA };
    default:       return { anak: KRITERIA_ANAK_SMP, ortu: KRITERIA_ORTU_SMP };
  }
}

/**
 * Sinkronisasi Hijrah pernah menulis alamat rumah ke kolom catatan penguji.
 * Alamat bukan catatan penguji, jadi jangan pernah ditampilkan/dipakai sebagai catatan.
 * Blok alamat berakhir pada baris kosong pertama: tanpa baris kosong berarti seluruh isinya
 * hanyalah alamat, dan yang setelah baris kosong adalah catatan sungguhan.
 */
export function bersihkanCatatanAlamat(catatan?: string | null): string {
  const raw = String(catatan ?? '');
  if (!raw.trimStart().toUpperCase().startsWith('ALAMAT:')) return raw;
  const baris = raw.split('\n');
  const batas = baris.findIndex((l, i) => i > 0 && l.trim() === '');
  if (batas === -1) return '';
  return baris.slice(batas + 1).join('\n').trim();
}

/**
 * Hitung nilai akhir & kelulusan sesuai bobot referensi:
 *   SD/TK  → Wawancara 100% (tanpa tes hafalan)
 *   SMP/SMA/MTA → Wawancara 30%, Matematika 35%, Hafalan 35%
 * `hafalanMax` = jumlah baris target setor hafalan lembaga (SMP/SMA 10, MTA 15);
 * nilai di atas target tetap dihitung penuh.
 * KKM: ≥70 LULUS, 60–69 CADANGAN, <60 TIDAK LULUS
 */
export function calculateKelulusan(
  penilaianAnak: Record<string, number>,
  penilaianOrtu: Record<string, number>,
  mathCorrect: number,
  hafalanBenar: number,
  lembaga: string,
  hafalanMax: number = 15,
): { finalScore: number; status: 'LULUS' | 'CADANGAN' | 'TIDAK LULUS'; breakdown: { interview: number; math: number; hafalan: number } } {
  const maxBaris = Math.max(1, Math.round(hafalanMax));
  const mathOk    = Math.max(0, Math.min(5,  Math.round(mathCorrect)));
  const hafalanOk = Math.max(0, Math.min(maxBaris, Math.round(hafalanBenar)));

  const allInterviewScores = [
    ...Object.values(penilaianAnak  || {}),
    ...Object.values(penilaianOrtu || {}),
  ];

  let interviewPct = 0;
  if (allInterviewScores.length > 0) {
    const avg = allInterviewScores.reduce((s, v) => s + v, 0) / allInterviewScores.length;
    interviewPct = (avg / 5) * 100;
  }

  const mathPct    = (mathOk    / 5)  * 100;
  const hafalanPct = (hafalanOk / maxBaris) * 100;

  let raw: number;
  if (lembaga === 'SDITA') {
    raw = interviewPct;                                        // 100% wawancara
  } else {
    raw = interviewPct * 0.30 + mathPct * 0.35 + hafalanPct * 0.35;
  }

  const finalScore = Math.round(raw * 100) / 100;
  const status = finalScore >= 70 ? 'LULUS' : finalScore >= 60 ? 'CADANGAN' : 'TIDAK LULUS';

  return {
    finalScore,
    status,
    breakdown: {
      interview: Math.round(interviewPct * 100) / 100,
      math:      Math.round(mathPct      * 100) / 100,
      hafalan:   Math.round(hafalanPct   * 100) / 100,
    },
  };
}

// Legacy exports (kept for backward compat if used elsewhere)
export const CRITERIA_PENILAIAN_ANAK = KRITERIA_ANAK_SMP;
export const CRITERIA_PENILAIAN_ORTU = KRITERIA_ORTU_SMP;

const D1_BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

// Mutasi /api/spmb wajib menyertakan token Firebase — Worker menolak request tanpa login (401).
async function getD1AuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = await getAuth().currentUser?.getIdToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  } catch (err) {
    console.warn('[spmbService] Gagal mengambil token Firebase:', err);
  }
  return headers;
}

// Badge & filter hasil tes membandingkan 'LULUS'/'SUDAH DIUJI' secara ketat, sedangkan
// sinkron Hijrah pernah menyimpan status_kelulusan dalam huruf kecil ('lulus').
// Normalisasi di sini menjaga badge tetap tampil walau baris lama belum diperbaiki di DB.
function normalisasiStatusSeleksi(rows: any[]): any[] {
  return (rows || []).map(row => {
    if (!row || typeof row !== 'object') return row;
    const kelulusan = String(row.kelulusan ?? '').toUpperCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    return {
      ...row,
      kelulusan: row.kelulusan ? (kelulusan === 'GAGAL' ? 'TIDAK LULUS' : kelulusan) : row.kelulusan,
      status: row.status ? String(row.status).toUpperCase().trim() : row.status,
    };
  });
}

export async function fetchSpmbStudents(): Promise<SpmbStudent[]> {
  const res = await fetch(`${D1_BASE_URL}/api/spmb`, {
    headers: { 'Accept': 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Gagal memuat data SPMB dari Cloudflare D1 (HTTP ${res.status})`);
  }
  const json = await res.json();
  if (!json || !Array.isArray(json.data)) {
    throw new Error('Respons data SPMB dari server tidak valid.');
  }
  return normalisasiStatusSeleksi(json.data) as SpmbStudent[];
}

export async function saveSpmbEvaluation(
  spmbId: string,
  payload: {
    penilaianAnak: Record<string, number>;
    penilaianOrtu: Record<string, number>;
    mathCorrect?: number;
    hafalanBenar?: number;
    nilaiAkhir?: number;
    kelulusan?: string;
    catatanPenguji?: string;
    penguji?: string;
    petugas?: string;
    riwayatPenyakit?: string;
    pekerjaanOrangTua?: string;
    mathJawaban?: Record<string, string>;
    /** ISO string = masa perbaikan aktif; null = hapus penanda; undefined = jangan sentuh. */
    masaPerbaikanAt?: string | null;
    currentData?: any;
  }
): Promise<boolean> {
  // Sanitasi kelulusan sesuai CHECK constraint DB: 'LULUS' | 'CADANGAN' | 'TIDAK LULUS'
  let validKelulusan = String(payload.kelulusan || 'LULUS').toUpperCase().trim();
  if (!['LULUS', 'CADANGAN', 'TIDAK LULUS'].includes(validKelulusan)) {
    validKelulusan = 'LULUS';
  }

  // Kolom nilaiAkhir di database bertipe INTEGER (tidak menerima desimal)
  const integerNilaiAkhir = Math.round(Number(payload.nilaiAkhir) || 0);

  const updateBody: any = {
    penilaianAnak: payload.penilaianAnak || {},
    penilaianOrtu: payload.penilaianOrtu || {},
    mathCorrect: Math.round(Number(payload.mathCorrect) || 0),
    hafalanBenar: Math.round(Number(payload.hafalanBenar) || 0),
    nilaiAkhir: integerNilaiAkhir,
    kelulusan: validKelulusan,
    catatanPenguji: payload.catatanPenguji ?? '',
    penguji: payload.penguji || 'Panitia SPMB',
    riwayatPenyakit: payload.riwayatPenyakit ?? '',
    pekerjaanOrangTua: payload.pekerjaanOrangTua ?? '',
    status: 'SUDAH DIUJI',
  };

  if (payload.petugas !== undefined || payload.mathJawaban !== undefined || payload.masaPerbaikanAt !== undefined) {
    updateBody.data = {
      ...(payload.currentData || {}),
      ...(payload.petugas !== undefined ? { petugas: payload.petugas } : {}),
      ...(payload.mathJawaban !== undefined ? { mathJawaban: payload.mathJawaban } : {}),
      ...(payload.masaPerbaikanAt !== undefined ? { masaPerbaikanAt: payload.masaPerbaikanAt } : {}),
    };
  }

  // Cloudflare D1 adalah satu-satunya penyimpan data SPMB yang dibaca UI.
  try {
    const res = await fetch(`${D1_BASE_URL}/api/spmb/${encodeURIComponent(spmbId)}`, {
      method: 'PATCH',
      headers: await getD1AuthHeaders(),
      body: JSON.stringify(updateBody),
    });
    if (!res.ok) {
      console.warn('[spmbService] D1 menolak update SPMB:', res.status, await res.text().catch(() => ''));
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[spmbService] Gagal update ke D1:', err);
    return false;
  }
}

// Kirim milestone hasil seleksi (tes/lulus) ke aplikasi Hijrah, lalu simpan penandanya di D1.
export async function pushSpmbMilestoneToHijrah(
  spmbId: string
): Promise<{ ok: boolean; milestone?: string; error?: string }> {
  try {
    const res = await fetch(`${D1_BASE_URL}/api/spmb/${encodeURIComponent(spmbId)}/push-milestone`, {
      method: 'POST',
      headers: await getD1AuthHeaders(),
      body: JSON.stringify({}),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.ok) {
      return { ok: false, error: body?.error || `Gagal push ke Hijrah (HTTP ${res.status})` };
    }
    return { ok: true, milestone: body.milestone };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Gagal menghubungi server' };
  }
}

/**
 * Jenis penanda "sudah diserahkan ke orang tua" per peserta.
 * - 'jadwal'      → kolom `wa_sent_at` (badge di tab Jadwal Tes)
 * - 'kelulusan'   → kolom `wa_sent_kelulusan_at` (pengumuman hasil seleksi)
 * - 'surat'       → kolom `surat_sent_at` (PDF Surat Keterangan diserahkan)
 * Masing-masing terpisah supaya "sudah dikabari lulus" tidak membuat badge
 * jadwal ikut berubah, dan surat yang belum diserahkan tetap terlihat kurang.
 */
export type JenisWaSpmb = 'jadwal' | 'kelulusan' | 'surat';

/** Tandai satu peserta. Worker mengabaikan hak istimewa apa pun di jalur ini, cukup login. */
export async function tandaiWaTerkirim(spmbId: string, jenis: JenisWaSpmb = 'jadwal', hapus = false): Promise<boolean> {
  try {
    const res = await fetch(`${D1_BASE_URL}/api/spmb/${encodeURIComponent(spmbId)}/wa-sent`, {
      method: 'PATCH',
      headers: await getD1AuthHeaders(),
      body: JSON.stringify({ jenis, hapus }),
    });
    const body = await res.json().catch(() => null);
    return !!body?.ok;
  } catch {
    return false;
  }
}

/** Tandai banyak peserta sekaligus — satu D1 batch di Worker, bukan N permintaan. */
export async function tandaiWaTerkirimBulk(spmbIds: string[], jenis: JenisWaSpmb = 'jadwal', hapus = false): Promise<boolean> {
  if (spmbIds.length === 0) return true;
  try {
    const res = await fetch(`${D1_BASE_URL}/api/spmb-jadwal/bulk-wa-sent`, {
      method: 'POST',
      headers: await getD1AuthHeaders(),
      body: JSON.stringify({ santri_ids: spmbIds, jenis, hapus }),
    });
    const body = await res.json().catch(() => null);
    return !!body?.ok;
  } catch {
    return false;
  }
}

export async function plotSpmbStudentsToDatabase(
  studentsToPlot: SpmbStudent[],
  targetLembaga: string,
  targetKelas: string,
  targetAngkatan?: string
): Promise<{ successCount: number; errorCount: number }> {
  let successCount = 0;
  let errorCount = 0;

  // Pre-fetch existing students to prevent overwriting active students
  let existingStudentsMap: Record<string, any> = {};
  try {
    const { getStudents } = await import('@/services/globalStudentCache');
    const cached = await getStudents({ includeInactive: true });
    cached.forEach((st: any) => {
      existingStudentsMap[st.id] = st;
    });
  } catch (e) {
    console.error('Error reading students for duplicate check:', e);
  }

  for (const s of studentsToPlot) {
    try {
      const details: SpmbStudent['data'] = s.data || ({} as SpmbStudent['data']);
      const cleanNik = String(details.nik || '').replace(/'/g, '').trim();

      // Check if student already exists by name or NIK or NoTes (only within same target lembaga)
      let matchedKey = '';
      const normName = String(details.namaSiswa || '').trim().toLowerCase();
      const targetT = targetLembaga.toUpperCase();

      Object.entries(existingStudentsMap).forEach(([id, val]: [string, any]) => {
        if (!val || typeof val !== 'object') return;
        const exTingkat = String(val.tingkat || val.institution || val.lembaga || '').toUpperCase();
        // Alumni jenjang lain (misal alumni SDITA daftar SMPITA) tidak boleh menimpa data jenjang lamanya
        if (exTingkat && exTingkat !== targetT) return;

        const exName = String(val.nama || '').trim().toLowerCase();
        const exNik = String(val.nik || '').trim();
        const exNoTes = String(val.noTes || '').trim();

        if (cleanNik && exNik && cleanNik === exNik) {
          matchedKey = id;
        } else if (s.noTes && exNoTes && String(s.noTes).trim() === exNoTes) {
          matchedKey = id;
        } else if (normName && exName === normName) {
          matchedKey = id;
        }
      });

      // Tentukan status santri:
      // Jika angkatan untuk tahun ajaran mendatang (misal 2027/2028 > 2026), status adalah 'Calon'
      // agar tidak terhitung sebagai santri aktif di tahun ajaran berjalan (2026/2027).
      let initialStatus = 'Aktif';
      const yearMatch = String(targetAngkatan || '').match(/^(\d{4})/);
      if (yearMatch && parseInt(yearMatch[1], 10) > 2026) {
        initialStatus = 'Calon';
      }

      const payload: any = {
        nama: details.namaSiswa || 'Santri Baru',
        noTes: s.noTes || '',
        nis: '',
        nisn: '',
        nik: cleanNik || '',
        kelas: targetKelas,
        tingkat: targetLembaga,
        institution: targetLembaga,
        lembaga: targetLembaga,
        jenisKelamin: details.jenisKelamin === 'Laki-laki' || details.jenisKelamin === 'L' ? 'L' : 'P',
        tanggalLahir: details.tanggalLahir || '',
        tempatLahir: details.tempatLahir || '',
        namaAyah: details.namaOrangTua || '',
        hpOrtu: details.kontakOrtu || '',
        dormitory: details.asrama === 'ASRAMA' || details.asrama === 'Asrama' ? 'Asrama' : 'Non Asrama',
        status: initialStatus,
        points: 0,
        totalHafalan: s.hafalanBenar || 0,
        updatedAt: new Date().toISOString(),
      };

      if (targetAngkatan) {
        const m = String(targetAngkatan).match(/^(\d{4})/);
        payload.angkatan = m ? m[1] : targetAngkatan;
      }

      const idSantriHijrah = normalizeIdSantriFormat(details.idSantri || (details as any).id_santri) || '';
      const idSantriValid = isValidIdSantri(idSantriHijrah) ? idSantriHijrah : '';
      const idSantriBentrok = idSantriValid
        ? Object.entries(existingStudentsMap).some(([id, val]: [string, any]) =>
            id !== matchedKey && normalizeIdSantriFormat(val?.id_santri) === idSantriValid
          )
        : false;
      const idSantriFinal = idSantriValid && !idSantriBentrok ? idSantriValid : '';

      if (matchedKey) {
        // Safe update: Only update if existing student doesn't have active non-calon class
        const existingVal = existingStudentsMap[matchedKey];
        const existingClass = String(existingVal?.kelas || '').trim();
        const isExistingActiveClass = existingClass !== '' && !existingClass.toLowerCase().includes('calon');

        if (!isExistingActiveClass) {
          payload.id_santri = idSantriFinal || existingVal?.id_santri || undefined;
          await fetch(`${D1_BASE_URL}/api/students/${encodeURIComponent(matchedKey)}`, {
            method: 'PUT',
            headers: await getD1AuthHeaders(),
            body: JSON.stringify(payload)
          }).catch(() => null);

          successCount++;
        } else {
          // If already active in class (e.g. 8A), keep active class, status, and angkatan, only update info
          delete payload.kelas;
          delete payload.tingkat;
          delete payload.institution;
          delete payload.lembaga;
          delete payload.status;
          delete payload.angkatan;
          await fetch(`${D1_BASE_URL}/api/students/${encodeURIComponent(matchedKey)}`, {
            method: 'PATCH',
            headers: await getD1AuthHeaders(),
            body: JSON.stringify(payload)
          }).catch(() => null);

          successCount++;
        }
      } else {
        // Create new student record
        const newId = `std_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        payload.id = newId;
        payload.createdAt = new Date().toISOString();
        if (idSantriFinal) payload.id_santri = idSantriFinal;

        await fetch(`${D1_BASE_URL}/api/students`, {
          method: 'POST',
          headers: await getD1AuthHeaders(),
          body: JSON.stringify(payload)
        }).catch(() => null);

        successCount++;
      }
    } catch (err) {
      console.error('Error plotting SPMB student:', err);
      errorCount++;
    }
  }

  if (successCount > 0) {
    const { invalidateStudentCache } = await import('@/services/globalStudentCache');
    invalidateStudentCache();
  }

  return { successCount, errorCount };
}
