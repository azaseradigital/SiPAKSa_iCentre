import { 
  KRITERIA_ANAK_SD, 
  KRITERIA_ORTU_SD, 
  KRITERIA_ANAK_SMP, 
  KRITERIA_ORTU_SMP, 
  KRITERIA_ANAK_SMA, 
  KRITERIA_ORTU_SMA, 
  KRITERIA_ANAK_MTA, 
  KRITERIA_ORTU_MTA,
  KRITERIA_ANAK_TK,
  KRITERIA_ORTU_TK,
} from './spmbService';
import { TKTA } from '@/lib/spmbLembaga';
import { getAuth } from 'firebase/auth';
import { getPertanyaanWawancara } from './spmbPanduanWawancara';

const D1_BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const user = getAuth().currentUser;
    if (user) {
      const token = await user.getIdToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }
  } catch {}
  return headers;
}

export const defaultRubrikSantri: Record<string, string> = {
  'Bangun Pagi': '1: sering bangun lewat Subuh; 3: bangun Subuh dengan diingatkan; 5: bangun sebelum Subuh konsisten.',
  'Sholat Lima Waktu': '1: hampir tidak sholat; tidak ada komitmen. 2: sholat jarang; perlu dorongan kuat. 3: sholat sebagian; kadang lalai tanpa alasan kuat. 4: sholat konsisten; sesekali luput dengan alasan jelas. 5: sholat rutin; disiplin; komitmen kuat.',
  'Iqra (menyimak bacaan Iqra)': '1: belum mengenal huruf/iqra; 3: dapat menyimak iqra dasar; 5: menyimak lancar dan benar.',
  'Pengenalan huruf Hijaiyah': '1: belum kenal; 3: kenal sebagian huruf; 5: kenal semua huruf dan makhraj dasar.',
  'Jumlah Hafalan': '1: belum ada hafalan (0–1 baris). 2: hafalan sangat sedikit (2–4 baris); sering salah. 3: hafalan dasar (5–8 baris); ada koreksi. 4: hafalan cukup (9–12 baris); ketepatan baik. 5: hafalan kuat (13–15 baris); tepat dan mantap.',
  'Penilaian Bacaan hafalan': '1: terbata dan banyak salah; 3: lancar sebagian; 5: lancar jelas dan benar.',
  'Penilaian Tajwid hafalan': '1: sering salah tajwid; 3: tajwid dasar cukup; 5: tajwid baik dan konsisten.',
  "Bersedia Menghafal Al Qur'an Setiap Hari": '1: menolak; 3: bersedia bila dibimbing; 5: semangat dan konsisten.',
  'Pengenalan abjad dan angka': '1: belum kenal; 3: kenal sebagian; 5: kenal semua huruf/angka.',
  'Kemampuan Membaca': '1: belum mengenal huruf; tidak mampu membentuk suku kata. 2: mengenal sebagian huruf; membaca terputus-putus dengan banyak salah. 3: membaca kata sederhana; kesalahan masih ada namun dipahami. 4: membaca lancar teks pendek; intonasi cukup; sedikit salah. 5: membaca lancar teks variatif; intonasi dan pemahaman baik.',
  'Kemampuan Menulis': '1: belum bisa; 3: menulis huruf/kalimat sederhana; 5: tulisan rapi dan jelas.',
  'Kemampuan Berhitung': '1: belum bisa; 3: tambah/kurang sederhana; 5: berhitung lancar sesuai jenjang.',
  'Meninggalkan HP Game, Musik, Nonton Film': '1: ketergantungan tinggi; 3: mulai dikurangi; 5: ditinggalkan/terkendali konsisten.',
  "Rutinitas Baca Al Qur'an": '1: jarang; 3: 3–4 kali/minggu; 5: setiap hari konsisten.',
  "Kemampuan Baca Al Qur'an | TES BACA QUR'AN": '1: terbata, banyak salah; 3: cukup lancar, salah minor; 5: lancar, tajwid baik.',
  'Nilai Tugas Hafalan': '1: tugas jarang tuntas; 3: tuntas sebagian; 5: tuntas konsisten.',
  'Nilai Tajwid': '1: sering salah; 3: cukup; 5: baik dan konsisten.',
  "Bersedia Menghafal Al Qur'an sesuai target Setiap hari": '1: menolak; 3: bersedia bila diarahkan; 5: konsisten sesuai target.',
  'Bersedia diberi sanksi jika tidak menghafal': '1: tidak bersedia; 3: bersedia dengan syarat; 5: bersedia dan patuh.',
  'Kegiatan di rumah setelah isya dan Setelah subuh': '1: tidak teratur; 3: kadang teratur; 5: teratur untuk ibadah/belajar.',
  'Alasan memilih sekolah di At Tauhid': '1: tidak jelas; 3: cukup jelas; 5: alasan kuat dan sejalan visi.',
  'Alasan memilih MTA At Tauhid': '1: tidak jelas; 3: cukup jelas; 5: alasan kuat dan sejalan visi MTA.',
  'Komitmen tidak memiliki HP secara pribadi': '1: tidak komit; 3: komit dengan pengecualian; 5: komit penuh.',
  'Komitmen untuk menaati semua aturan pondok': '1: sering melanggar; 3: kadang melanggar; 5: taat aturan.',
  'Komitmen Tidak Menonton Tayangan Tidak Mendidik': '1: sering menonton; 3: mulai dikurangi; 5: meninggalkan konsisten.',
  'Prestasi yang pernah diraih': '1: belum ada; 3: ada tingkat sekolah; 5: beragam/tingkat lebih tinggi.'
};

export const defaultRubrikOrtu: Record<string, string> = {
  'Penampilan orang tua': '1: Tidak sopan dan tidak syar\'i. 2: Kurang rapi, sebagian tidak sesuai syariat. 3: Cukup rapi, menutup aurat namun belum sepenuhnya syar\'i. 4: Rapi, sopan, dan sesuai adab berpakaian Islami. 5: Syar\'i, rapi, dan mencerminkan keteladanan Islami.',
  'Sikap orang tua jika anak tidak sholat 5 waktu': '1: abai; 3: mengingatkan kadang; 5: tegas dan membimbing.',
  'Tipe anak (cari Info dari orang tua)': '1: mudah emosi/sulit diarahkan; 3: kadang sulit; 5: kooperatif dan disiplin.',
  'Kajian yang diikuti orang tua': '1: Jarang atau tidak pernah mengikuti kajian. 2: Sesekali hadir, tanpa istiqamah. 3: Kadang mengikuti kajian umum. 4: Cukup rutin mengikuti kajian keislaman. 5: Rutin mengikuti kajian sunnah dan bersemangat menuntut ilmu.',
  'Kesanggupan orang tua mengikuti kajian dan Program Tahsin Wali Santri': '1: tidak sanggup; 3: sanggup sebagian; 5: sanggup konsisten.',
  'Kesanggupan mengikuti kajian dan Program Tahsin Wali Santri': '1: tidak sanggup; 3: sanggup sebagian; 5: sanggup konsisten.',
  'Alasan memilih sekolah di At Tauhid': '1: Alasan tidak jelas atau bersifat umum (misal: ikut-ikutan, dekat rumah). 2: Ada alasan, namun kurang menunjukkan kesadaran akan visi Islami sekolah. 3: Alasan cukup jelas dan menunjukkan keinginan menyekolahkan anak di lingkungan Islami. 4: Alasan selaras dengan tujuan pendidikan Islam dan pembinaan akhlak. 5: Alasan sangat jelas, selaras dengan visi-misi At-Tauhid dalam membentuk generasi Qur\'ani dan berakhlak sunnah.',
  'Alasan memilih MTA At Tauhid': '1: Alasan tidak jelas atau bersifat umum. 2: Ada alasan, namun kurang menunjukkan kesadaran akan visi MTA. 3: Alasan cukup jelas dan ingin anak hafidz. 4: Alasan selaras dengan pendidikan Al-Qur\'an. 5: Alasan sangat jelas dan selaras visi MTA 30 Juz.',
  'Pernyataan sanggup sekolah meski kurikulumnya berat': '1: ragu; 3: sanggup dengan catatan; 5: sanggup tegas.',
  'Komitmen melarang anak menonton tayangan tidak mendidik': '1: Tidak konsisten; anak masih bebas menonton tayangan tidak mendidik. 2: Sudah menasihati, tetapi belum tegas membatasi tontonan anak. 3: Mulai konsisten mengawasi tontonan anak, namun belum sepenuhnya terkontrol. 4: Konsisten mengarahkan anak pada tontonan bermanfaat dan islami. 5: Konsisten dan tegas melarang anak menonton tayangan tidak mendidik, serta menanamkan adab dan nilai syar\'i dalam penggunaan media.',
  'Komitmen tidak memberikan HP kepada anak': '1: tidak komit; 3: komit bersyarat; 5: komit penuh.',
  'Cara orang tua agar anak bisa menghafal': '1: tanpa rencana; 3: rencana dasar; 5: rencana jelas dan pendampingan.',
  'Komitmen membantu membimbing anak menghafal di rumah': '1: tidak sanggup; tidak ada waktu/komitmen. 2: sanggup terbatas; tanpa rencana jelas. 3: sanggup dengan rencana dasar; konsistensi sedang. 4: sanggup dengan rencana terstruktur; konsisten. 5: sangat sanggup; rencana detail; komitmen tinggi.',
  'Kesanggupan membimbing anak menghafal di rumah': '1: tidak sanggup; tidak ada waktu/komitmen. 2: sanggup terbatas; tanpa rencana jelas. 3: sanggup dengan rencana dasar; konsistensi sedang. 4: sanggup dengan rencana terstruktur; konsisten. 5: sangat sanggup; rencana detail; komitmen tinggi.',
  'Kesanggupan melunasi uang pangkal': '1: tidak sanggup; 3: sanggup bertahap; 5: sanggup sesuai ketentuan.',
  'Kesanggupan membayar biaya tambahan kegiatan': '1: keberatan; 3: bersedia terbatas; 5: bersedia sesuai ketentuan.',
  'Kesanggupan melunasi biaya daftar ulang': '1: tidak sanggup; 3: sanggup bertahap; 5: sanggup tepat waktu.',
  'Kesanggupan melunasi biaya daftar ulang Rp. 600.000': '1: tidak sanggup; 3: sanggup bertahap; 5: sanggup tepat waktu.',
  'Sikap terhadap uang pangkal tidak bisa dikembalikan': '1: tidak setuju; 3: setuju dengan catatan; 5: setuju dan paham aturan.',
  'Kesanggupan mentaati semua aturan sekolah': '1: Kurang siap menaati aturan sekolah. 3: Siap menaati sebagian aturan, namun masih perlu bimbingan. 5: Siap dan berkomitmen penuh menaati seluruh aturan sekolah dengan kesadaran syar\'i.',
  'Sikap terhadap Peraturan kredit poin': '1: menolak; 3: menerima sebagian; 5: menerima dan mendukung.',
  'Sikap terhadap SPP paling lambat tgl 10': '1: tidak setuju; 3: setuju dengan catatan; 5: setuju dan siap patuhi.',
  'Sikap terhadap Peraturan Pengabdian santri': '1: menolak; 3: menerima sebagian; 5: menerima dan mendukung.',
  'Sikap terhadap Ijazah pondok diberikan setelah 1 tahun': '1: menolak; 3: ragu; 5: menerima dan paham tujuan.',
  'Penilaian terhadap Anak': '1: Kurang sopan, enggan berinteraksi. 3: Bersikap netral; menjawab seperlunya. 5: Menunjukkan adab yang baik, sopan, percaya diri, dan berkarakter Qur\'ani.',
  'Penilaian terhadap orang tua': '1: tidak kooperatif; 3: cukup kooperatif; 5: kooperatif aktif.',
  'Peraturan kredit poin': '1: menolak; 3: menerima sebagian; 5: menerima dan mendukung.',
  'Prestasi yang diraih di Sekolah': '1: belum ada; 3: tingkat sekolah; 5: tingkat daerah/nasional.'
};

export interface PointCriteria {
  1?: string;
  2?: string;
  3?: string;
  4?: string;
  5?: string;
}

/**
 * Kriteria TK (TKTA). Ditulis sebagai objek, bukan teks "1: ... 2: ..." seperti lembaga
 * lain: teks kriteria TK memuat angka usia ("3-4 tahun") dan frekuensi ("1-2 kali
 * seminggu") yang akan salah dipotong oleh parseCriteriaTextToPoints.
 * Kuncinya = nama butir di `spmbService.KRITERIA_ANAK_TK` / `KRITERIA_ORTU_TK`.
 */
export const RUBRIK_TK_PENILAIAN: Record<string, PointCriteria> = {
  'Berapa umur Ananda Sholih/Sholihah?': {
    1: 'Di bawah 3 tahun; belum masuk usia TK, perlu pertimbangan khusus.',
    2: '3-4 tahun; di bawah usia ideal TK-A, butuh pendampingan ekstra.',
    3: 'Tepat 4 tahun; memenuhi batas minimal TK-A.',
    4: '4-5 tahun; usia ideal TK-A dan sudah siap belajar dalam kelompok.',
    5: '5-6 tahun; usia ideal TK-B, siap langsung ikut program tahfizh TK.',
  },
  'Bagaimana tipe Ananda Sholih/Sholihah di rumah?': {
    1: 'Sulit diatur; mudah emosi, melempar barang, atau justru menarik diri.',
    2: 'Rewel dan mudah menangis; mau menurut hanya setelah dibujuk keras.',
    3: 'Aktif wajar; mau mengikuti aturan bila diingatkan.',
    4: 'Tenang dan penurut; mudah diarahkan, mau menunggu giliran.',
    5: 'Ceria, sopan, mandiri; mudah dekat dengan guru dan bermain tertib dengan teman.',
  },
  'Apakah Ananda termasuk anak berkebutuhan khusus?': {
    1: 'Terdiagnosis kebutuhan khusus berat; belum dapat ikut kelas reguler tanpa guru pendamping.',
    2: 'Ada indikasi kuat (belum bicara, sangat hiperaktif, tidak menatap); perlu asesmen dan pendampingan.',
    3: 'Hambatan ringan; masih dapat diikuti di kelas dengan perhatian tambahan.',
    4: 'Tidak ada kebutuhan khusus; hanya perlu penyesuaian kecil di awal masuk.',
    5: 'Perkembangan sesuai usia, tidak ada kebutuhan khusus; siap ikut kelas reguler.',
  },
  'Apakah Ananda Sholih/Sholihah suka bermain HP?': {
    1: 'Sangat tergantung HP; mengamuk saat HP diambil.',
    2: 'Sering minta HP/tablet; mau berhenti hanya bila diancam.',
    3: 'Suka HP, tetapi mau berhenti setelah diberi batas waktu.',
    4: 'Lebih suka bermain bersama teman; HP hanya sesekali.',
    5: 'Tidak tertarik HP; mudah diajak mengaji dan bermain aktivitas lain.',
  },
  'Apakah Ananda Sholih/Sholihah sholat berjamaah di Masjid bersama orang tua?': {
    1: 'Belum mengenal sholat; belum pernah ke masjid.',
    2: 'Pernah ke masjid tetapi hanya bermain, belum ikut barisan jamaah.',
    3: 'Sholat berjamaah di rumah; sesekali ikut ke masjid bersama orang tua.',
    4: 'Rutin ke masjid bersama orang tua, masih perlu diingatkan waktunya.',
    5: 'Rutin sholat berjamaah ke masjid bersama orang tua tanpa diminta.',
  },
  "Apakah orang tua mengajarkan Iqro' di rumah?": {
    1: 'Belum pernah membimbing; orang tua sendiri belum lancar membaca Iqro.',
    2: 'Sangat jarang mendampingi; tanpa jadwal.',
    3: "Membimbing 1-2 kali seminggu; masih mengandalkan guru.",
    4: 'Hampir setiap hari membimbing Iqro dan memonitor tugas dari guru.',
    5: "Setiap hari membimbing Iqro, mampu memeriksa bacaan, dan melanjutkan setoran di rumah.",
  },
};

export interface RubrikItem {
  id: string;
  name: string;
  category: 'anak' | 'ortu';
  active: boolean;
  order: number;
  criteria: PointCriteria;
  panduan?: string;
}

export interface LembagaRubrikConfig {
  anak: RubrikItem[];
  ortu: RubrikItem[];
}

export interface SpmbMathQuestion {
  id: string;
  no: number;
  soal: string;
  pilihan: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  kunci: 'A' | 'B' | 'C' | 'D';
  pembahasan: string;
  /** 'A' = peserta cukup mengerjakan salah satu butir di bagian ini; 'B' (default) = wajib semua. */
  bagian?: 'A' | 'B';
}

/** Bagian A dinilai satu butir saja: butir A lain tidak ikut dihitung. */
export function saringButirDinilai<T extends SpmbMathQuestion>(list: T[], jawaban: Record<string, string>) {
  const bagianA = list.filter((q) => q.bagian === 'A');
  const dipilihA = bagianA.find((q) => jawaban[q.id]);
  const dinilai = list.filter((q) => q.bagian !== 'A' || q === dipilihA);
  const diKoreksi = dinilai.filter((q) => jawaban[q.id]);
  const benar = diKoreksi.filter((q) => jawaban[q.id] === String(q.kunci).toUpperCase()).length;
  return { dinilai, diKoreksi: diKoreksi.length, benar, dipilihA };
}

/** Jumlah butir yang dihitung untuk nilai, tanpa melihat jawaban (dipakai lembar soal). */
export const jumlahButirMath = (list: Pick<SpmbMathQuestion, 'bagian'>[]) =>
  list.filter((q) => q.bagian !== 'A').length + (list.some((q) => q.bagian === 'A') ? 1 : 0);

export interface SpmbHafalanQuestion {
  id: string;
  paketName: string;
  surahNumber: number;
  surahName: string;
  halaman: number;
  ayatMulai: number;
  ayatAkhir: number;
  targetBaris: number; // default 15 baris
  catatanPenguji?: string;
  urutan?: number; // posisi di daftar; paket PERTAMA menentukan batas baris setor
}

/**
 * Batas baris setor hafalan yang dipakai modal Uji & Nilai dan rumus nilai akhir.
 * Sumber kebenaran = target_baris paket lembaga (bisa diubah lewat Rubrik & Soal);
 * angka di bawah hanya dipakai bila konfigurasi belum termuat.
 * SD/TK tidak punya tes hafalan — bagian itu disembunyikan oleh pemanggil.
 */
export const HAFALAN_MAX_RUJUKAN: Record<string, number> = { SMPITA: 10, SMAITA: 10, MTA: 15 };

export function maxBarisHafalan(
  paket: Pick<SpmbHafalanQuestion, 'targetBaris'>[] | undefined,
  lembaga: string,
): number {
  const dariPaket = Math.round(Number(paket?.[0]?.targetBaris) || 0);
  if (dariPaket > 0) return Math.min(50, dariPaket);
  return HAFALAN_MAX_RUJUKAN[lembaga] ?? 15;
}

/** Posisi array = urutan yang tersimpan, jadi memindah item cukup tukar indeks. */
export function pindahIndex<T>(list: T[], dari: number, ke: number): T[] {
  const next = [...list];
  const [item] = next.splice(dari, 1);
  next.splice(ke, 0, item);
  return next;
}

export interface SpmbTestConfig {
  rubrik: Record<string, LembagaRubrikConfig>; // key: 'TKTA' | 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA'
  mathQuestions: Record<string, SpmbMathQuestion[]>; // key: 'SMPITA' | 'SMAITA' | 'MTA'
  hafalanQuestions: Record<string, SpmbHafalanQuestion[]>; // key: 'SMPITA' | 'SMAITA' | 'MTA'
  updatedAt?: string;
}

// Tugas hafalan yang dikirim lewat pesan WA — berbeda per lembaga & tipe santri (alumni/non-alumni).
export interface SpmbTugasHafalan {
  id: string;
  lembaga: string;
  tipe_santri: 'alumni' | 'non_alumni' | string;
  label: string;
  deskripsi: string;
  surah_from?: number | null;
  ayat_from?: number | null;
  surah_to?: number | null;
  ayat_to?: number | null;
  aktif: number;
  urutan: number;
}

// ── Default Rubrik Helper Generator ──

function parseCriteriaTextToPoints(rawDesc: string): PointCriteria {
  if (!rawDesc) {
    return {
      1: 'Sangat Kurang: Tidak menunjukkan indikator yang diharapkan.',
      2: 'Kurang: Indikator muncul sedikit, perlu banyak bantuan.',
      3: 'Cukup: Indikator muncul secara standar, cukup konsisten.',
      4: 'Baik: Indikator muncul jelas, konsisten dan mandiri.',
      5: 'Sangat Baik: Indikator sangat kuat, konsisten dan melebihi harapan.'
    };
  }

  const result: PointCriteria = {};
  
  // Try to parse format "1: ... 2: ... 3: ... 4: ... 5: ..."
  const p1Match = rawDesc.match(/1[:\s—]+(.*?)(?=\s*[2-5][:\s—]+|$)/i);
  const p2Match = rawDesc.match(/2[:\s—]+(.*?)(?=\s*[3-5][:\s—]+|$)/i);
  const p3Match = rawDesc.match(/3[:\s—]+(.*?)(?=\s*[4-5][:\s—]+|$)/i);
  const p4Match = rawDesc.match(/4[:\s—]+(.*?)(?=\s*5[:\s—]+|$)/i);
  const p5Match = rawDesc.match(/5[:\s—]+(.*?)$/i);

  if (p1Match && p1Match[1]) result[1] = p1Match[1].trim().replace(/;\s*$/, '');
  if (p2Match && p2Match[1]) result[2] = p2Match[1].trim().replace(/;\s*$/, '');
  if (p3Match && p3Match[1]) result[3] = p3Match[1].trim().replace(/;\s*$/, '');
  if (p4Match && p4Match[1]) result[4] = p4Match[1].trim().replace(/;\s*$/, '');
  if (p5Match && p5Match[1]) result[5] = p5Match[1].trim().replace(/;\s*$/, '');

  // Fill fallbacks if missing
  if (!result[1]) result[1] = 'Sangat kurang / belum mampu menunjukkan indikator.';
  if (!result[2]) result[2] = 'Kurang / perlu bimbingan intensif.';
  if (!result[3]) result[3] = 'Cukup / mampu memenuhi standar minimal.';
  if (!result[4]) result[4] = 'Baik / menunjukkan pemahaman dan sikap yang positif.';
  if (!result[5]) result[5] = 'Sangat baik / istiqomah dan mandiri.';

  return result;
}

export function getDefaultRubrikForLembaga(lembaga: string): LembagaRubrikConfig {
  if (lembaga === TKTA) {
    const bangun = (list: string[], kategori: 'anak' | 'ortu'): RubrikItem[] => list.map((name, idx) => {
      const id = `${kategori}_${idx + 1}`;
      return {
        id,
        name,
        category: kategori,
        active: true,
        order: idx + 1,
        criteria: RUBRIK_TK_PENILAIAN[name] ?? parseCriteriaTextToPoints(''),
        panduan: getPertanyaanWawancara(kategori, name, id) || '',
      };
    });
    return { anak: bangun(KRITERIA_ANAK_TK, 'anak'), ortu: bangun(KRITERIA_ORTU_TK, 'ortu') };
  }

  let anakList: string[] = [];
  let ortuList: string[] = [];

  switch (lembaga) {
    case 'SDITA':
      anakList = KRITERIA_ANAK_SD;
      ortuList = KRITERIA_ORTU_SD;
      break;
    case 'SMAITA':
      anakList = KRITERIA_ANAK_SMA;
      ortuList = KRITERIA_ORTU_SMA;
      break;
    case 'MTA':
      anakList = KRITERIA_ANAK_MTA;
      ortuList = KRITERIA_ORTU_MTA;
      break;
    case 'SMPITA':
    default:
      anakList = KRITERIA_ANAK_SMP;
      ortuList = KRITERIA_ORTU_SMP;
      break;
  }

  const anak: RubrikItem[] = anakList.map((item, idx) => {
    const raw = (defaultRubrikSantri as Record<string, string>)[item] || '';
    const id = `anak_${idx + 1}`;
    return {
      id,
      name: item,
      category: 'anak',
      active: true,
      order: idx + 1,
      criteria: parseCriteriaTextToPoints(raw),
      panduan: getPertanyaanWawancara('anak', item, id) || ''
    };
  });

  const ortu: RubrikItem[] = ortuList.map((item, idx) => {
    const raw = (defaultRubrikOrtu as Record<string, string>)[item] || '';
    const id = `ortu_${idx + 1}`;
    return {
      id,
      name: item,
      category: 'ortu',
      active: true,
      order: idx + 1,
      criteria: parseCriteriaTextToPoints(raw),
      panduan: getPertanyaanWawancara('ortu', item, id) || ''
    };
  });

  return { anak, ortu };
}

export function getDefaultMathQuestions(lembaga: string): SpmbMathQuestion[] {
  if (lembaga === TKTA) return [];   // TK dinilai dari wawancara saja
  const isSD = lembaga === 'SDITA';
  const isSMA = lembaga === 'SMAITA' || lembaga === 'MTA';

  if (isSD) {
    return [
      {
        id: 'sd_m_1',
        no: 1,
        soal: 'Hasil dari 125 + 238 adalah...',
        pilihan: { A: '353', B: '363', C: '373', D: '343' },
        kunci: 'B',
        pembahasan: '125 + 238 = 363.'
      },
      {
        id: 'sd_m_2',
        no: 2,
        soal: 'Hasil dari 500 - 185 adalah...',
        pilihan: { A: '315', B: '325', C: '310', D: '295' },
        kunci: 'A',
        pembahasan: '500 - 185 = 315.'
      },
      {
        id: 'sd_m_3',
        no: 3,
        soal: '7 x 8 = ...',
        pilihan: { A: '48', B: '54', C: '56', D: '64' },
        kunci: 'C',
        pembahasan: 'Perkalian 7 x 8 = 56.'
      },
      {
        id: 'sd_m_4',
        no: 4,
        soal: 'Ahmad memiliki 36 buah kurma, lalu dibagikan sama banyak kepada 4 temannya. Berapa butir kurma yang diterima setiap teman?',
        pilihan: { A: '7 butir', B: '8 butir', C: '9 butir', D: '10 butir' },
        kunci: 'C',
        pembahasan: '36 : 4 = 9 butir kurma.'
      },
      {
        id: 'sd_m_5',
        no: 5,
        soal: 'Nilai pecahan dari 2 bagian yang diarsir dari total 5 bagian sama besar adalah...',
        pilihan: { A: '1/5', B: '2/5', C: '3/5', D: '2/3' },
        kunci: 'B',
        pembahasan: '2 bagian dari 5 = 2/5.'
      }
    ];
  }

  if (isSMA) {
    // Id sma_m_6..10 (bukan 1..5) karena dua calon SMAITA sudah diuji dengan
    // naskah lama; jawaban tersimpanya harus tetap terbaca sebagai yatim, bukan
    // menempel pada soal yang berbeda.
    return [
      {
        id: 'sma_m_6',
        no: 1,
        soal: 'Hasil dari −25 × (8 + (−9)) ÷ (2 − 7) adalah...',
        pilihan: { A: '5', B: '−5', C: '125', D: '−125' },
        kunci: 'B',
        pembahasan: '8 + (−9) = −1, maka −25 × (−1) = 25. Penyebut 2 − 7 = −5, jadi 25 ÷ (−5) = −5.'
      },
      {
        id: 'sma_m_7',
        no: 2,
        soal: 'Hasil dari −2 × 3 ÷ (5 + 7) adalah...',
        pilihan: { A: '−2', B: '2', C: '−1/2', D: '1/2' },
        kunci: 'C',
        pembahasan: '−2 × 3 = −6 dan 5 + 7 = 12, maka −6 ÷ 12 = −1/2 (−0,5).'
      },
      {
        id: 'sma_m_8',
        no: 3,
        soal: 'Hasil dari −25 ÷ (5 × 1) + (8 − 1) adalah...',
        pilihan: { A: '2', B: '−12', C: '12', D: '−2' },
        kunci: 'A',
        pembahasan: '−25 ÷ (5 × 1) = −5, lalu 8 − 1 = 7, jadi −5 + 7 = 2.'
      },
      {
        id: 'sma_m_9',
        no: 4,
        soal: 'Hasil dari 1/4 + 3/4 − 10/40 adalah...',
        pilihan: { A: '1/2', B: '1', C: '4/3', D: '3/4' },
        kunci: 'D',
        pembahasan: 'Samakan penyebut ke 40: 10/40 + 30/40 − 10/40 = 30/40 = 3/4.'
      },
      {
        id: 'sma_m_10',
        no: 5,
        soal: 'Bentuk sederhana dari 3x + 4x + y + 5y adalah...',
        pilihan: { A: '7x + 6y', B: '8x + 5y', C: '13xy', D: '7x + 5y' },
        kunci: 'A',
        pembahasan: 'Suku sejenis digabung: 3x + 4x = 7x dan y + 5y = 6y, jadi 7x + 6y.'
      }
    ];
  }

  // Default SMPITA
  // Default SMPITA — Bagian A dikerjakan salah satu, Bagian B wajib semua.
  return [
    {
      id: 'smp_m_a1',
      no: 1,
      bagian: 'A',
      soal: 'Ibu membeli 3 kg gula seharga Rp15.000/kg. Jika ibu membayar Rp50.000, berapa kembalian yang ibu terima?',
      pilihan: { A: 'Rp 35.000', B: 'Rp 5.000', C: 'Rp 15.000', D: 'Rp 45.000' },
      kunci: 'B',
      pembahasan: 'Harga gula = 3 x Rp15.000 = Rp45.000. Kembalian = Rp50.000 - Rp45.000 = Rp5.000.'
    },
    {
      id: 'smp_m_1',
      no: 2,
      bagian: 'A',
      soal: 'Ayah membeli 3 karung beras, setiap karung berisi 25 kg beras. Berapa kilogram total beras yang dibeli oleh ayah?',
      pilihan: { A: '65 Kg', B: '70 Kg', C: '75 Kg', D: '85 Kg' },
      kunci: 'C',
      pembahasan: '3 x 25 kg = 75 kg.'
    },
    {
      id: 'smp_m_a2',
      no: 3,
      bagian: 'A',
      soal: 'Di sebuah perpustakaan ada 120 buku. 1/2 bagian buku adalah buku cerita. Berapa jumlah buku cerita di perpustakaan tersebut?',
      pilihan: { A: '30 buku', B: '60 buku', C: '80 buku', D: '240 buku' },
      kunci: 'B',
      pembahasan: '1/2 x 120 = 60 buku.'
    },
    {
      id: 'smp_m_2',
      no: 4,
      bagian: 'B',
      soal: '590 - 110 = ...',
      pilihan: { A: '450', B: '460', C: '480', D: '470' },
      kunci: 'C',
      pembahasan: '590 - 110 = 480.'
    },
    {
      id: 'smp_m_3',
      no: 5,
      bagian: 'B',
      soal: '19 x 8 = ...',
      pilihan: { A: '152', B: '153', C: '155', D: '154' },
      kunci: 'A',
      pembahasan: '19 x 8 = 152.'
    },
    {
      id: 'smp_m_4',
      no: 6,
      bagian: 'B',
      soal: '210 : 30 = ...',
      pilihan: { A: '6', B: '7', C: '8', D: '9' },
      kunci: 'B',
      pembahasan: '210 : 30 = 7.'
    },
    {
      id: 'smp_m_5',
      no: 7,
      bagian: 'B',
      soal: '1/2 + 2/4 = ...',
      pilihan: { A: '4', B: '3', C: '1', D: '2' },
      kunci: 'C',
      pembahasan: '1/2 = 2/4, maka 2/4 + 2/4 = 4/4 = 1.'
    }
  ];
}

export function getDefaultHafalanQuestions(lembaga: string): SpmbHafalanQuestion[] {
  if (lembaga === TKTA) return [];   // TK tidak punya setor hafalan
  if (lembaga === 'MTA') {
    return [
      {
        id: 'hafalan_mta_1',
        paketName: 'Paket A (Juz 30)',
        surahNumber: 78,
        surahName: 'An-Naba\'',
        halaman: 582,
        ayatMulai: 1,
        ayatAkhir: 17,
        targetBaris: 7,
        catatanPenguji: 'Simak kelancaran makharijul huruf, ketepatan mad tabi\'i dan ghunnah.'
      },
      {
        id: 'hafalan_mta_2',
        paketName: 'Paket B (Juz 30)',
        surahNumber: 19,
        surahName: 'Maryam',
        halaman: 583,
        ayatMulai: 1,
        ayatAkhir: 11,
        targetBaris: 15,
        catatanPenguji: 'Perhatikan waqaf dan kelancaran sambung ayat.'
      }
    ];
  }

  if (lembaga === 'SMAITA') {
    return [
      {
        id: 'hafalan_sma_1',
        paketName: 'Paket A',
        surahNumber: 67,
        surahName: 'Al-Mulk',
        halaman: 562,
        ayatMulai: 1,
        ayatAkhir: 12,
        targetBaris: 10,
        catatanPenguji: 'Uji hafalan 10 baris. Nilai ketepatan tajwid dan fashahah.'
      },
      {
        id: 'hafalan_sma_2',
        paketName: 'Paket B',
        surahNumber: 56,
        surahName: 'Al-Waqi\'ah',
        halaman: 534,
        ayatMulai: 1,
        ayatAkhir: 26,
        targetBaris: 10,
        catatanPenguji: 'Uji kelancaran hafalan baru dan ketahanan fokus santri.'
      }
    ];
  }

  // Default SMPITA
  return [
    {
      id: 'hafalan_smp_1',
      paketName: 'Paket Utama (Juz 30)',
      surahNumber: 78,
      surahName: 'An-Naba\'',
      halaman: 582,
      ayatMulai: 1,
      ayatAkhir: 20,
      targetBaris: 10,
      catatanPenguji: 'Penguji menyimak santri menghafalkan 10 baris. Beri skor jumlah baris benar (0-10).'
    },
    {
      id: 'hafalan_smp_2',
      paketName: 'Paket Cadangan (Juz 29/30)',
      surahNumber: 67,
      surahName: 'Al-Mulk',
      halaman: 562,
      ayatMulai: 1,
      ayatAkhir: 12,
      targetBaris: 10,
      catatanPenguji: 'Paket cadangan untuk santri yang sudah memiliki hafalan juz lebih banyak.'
    }
  ];
}

// ─── Menyalin konfigurasi antar lembaga ───

/** Kunci butir yang dicentang user di panel salin. id unik di dalam satu lembaga,
 *  jadi id + kategori sudah cukup sebagai identitas pilihan. */
export const kunciSalin = {
  rubrik: (item: RubrikItem) => `rubrik:${item.category}:${item.id}`,
  math: (q: SpmbMathQuestion) => `math:${q.id}`,
  hafalan: (h: SpmbHafalanQuestion) => `hafalan:${h.id}`,
};

export const saringRubrik = (config: LembagaRubrikConfig, terpilih: Set<string>): LembagaRubrikConfig => ({
  anak: (config.anak || []).filter(i => terpilih.has(kunciSalin.rubrik(i))),
  ortu: (config.ortu || []).filter(i => terpilih.has(kunciSalin.rubrik(i))),
});

export const saringMath = (list: SpmbMathQuestion[], terpilih: Set<string>): SpmbMathQuestion[] =>
  list.filter(q => terpilih.has(kunciSalin.math(q)));

export const saringHafalan = (list: SpmbHafalanQuestion[], terpilih: Set<string>): SpmbHafalanQuestion[] =>
  list.filter(h => terpilih.has(kunciSalin.hafalan(h)));

/** Item dikenali lintas lembaga lewat TEKS, bukan id: penilaian penguji juga di-key
 *  oleh nama kriteria (`penilaian_anak_json`), jadi nama yang sama = item yang sama. */
export const teksKunci = (teks?: string | null): string => (teks || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** Identitas butir saat membandingkan dua lembaga — dipakai gabungan DAN panel centang,
 *  supaya tanda "sudah ada di tujuan" yang dilihat user sama dengan yang dilewati. */
export const kunciKriteria = (item: RubrikItem): string => `${item.category}|${teksKunci(item.name)}`;
export const kunciSoalMath = (q: SpmbMathQuestion): string => teksKunci(q.soal);
export const kunciPaketHafalan = (h: SpmbHafalanQuestion): string =>
  `${teksKunci(h.paketName)}|${h.surahNumber}|${h.ayatMulai}|${h.ayatAkhir}`;

/** Item tempelan tidak boleh menabrak id yang sudah dipakai di lembaga tujuan. */
function idTempel(hadapan: string, terpakai: Set<string>): string {
  let kandidat = hadapan;
  let pengulangan = 2;
  while (terpakai.has(kandidat)) kandidat = `${hadapan}_${pengulangan++}`;
  terpakai.add(kandidat);
  return kandidat;
}

export interface HasilSalin<T> {
  /** isi lembaga tujuan sesudah menyalin = yang lama + yang baru di akhir */
  items: T[];
  baru: number;
  dilewati: number;
}

export interface HasilSalinRubrik {
  config: LembagaRubrikConfig;
  baru: number;
  dilewati: number;
}

/**
 * Salin tanpa menimpa: kriteria sumber yang namanya belum ada di tujuan dipasang di
 * PALING BELAKANG kategorinya, sehingga kriteria lama (dan posisinya, yang sudah
 * dinilai penguji) tidak pernah bergeser.
 */
export function gabungRubrik(sumber: LembagaRubrikConfig, tujuan: LembagaRubrikConfig): HasilSalinRubrik {
  const gabungSatu = (kategori: 'anak' | 'ortu') => {
    const lama = tujuan[kategori] || [];
    const namaTerpakai = new Set(lama.map(kunciKriteria));
    const idTerpakai = new Set(lama.map(i => i.id));
    const tambahan: RubrikItem[] = [];
    let dilewati = 0;
    for (const item of sumber[kategori] || []) {
      if (!teksKunci(item.name)) continue; // kriteria tanpa nama = baris rusak, jangan ikut disalin
      const kunci = kunciKriteria(item);
      if (namaTerpakai.has(kunci)) { dilewati++; continue; }
      namaTerpakai.add(kunci);
      tambahan.push({ ...item, category: kategori, id: idTempel(`${kategori}_${Date.now()}`, idTerpakai) });
    }
    return { items: [...lama, ...tambahan], baru: tambahan.length, dilewati };
  };
  const anak = gabungSatu('anak');
  const ortu = gabungSatu('ortu');
  return {
    config: { anak: anak.items, ortu: ortu.items },
    baru: anak.baru + ortu.baru,
    dilewati: anak.dilewati + ortu.dilewati,
  };
}

/** Soal dikenali dari teksnya; `no` tidak ikut dibandingkan karena dibangkitkan ulang dari posisi array. */
export function gabungMath(sumber: SpmbMathQuestion[], tujuan: SpmbMathQuestion[]): HasilSalin<SpmbMathQuestion> {
  const soalTerpakai = new Set(tujuan.map(kunciSoalMath));
  const idTerpakai = new Set(tujuan.map(q => q.id));
  const tambahan: SpmbMathQuestion[] = [];
  let dilewati = 0;
  for (const q of sumber) {
    if (!teksKunci(q.soal)) continue; // soal kosong = baris rusak, jangan ikut disalin
    const kunci = kunciSoalMath(q);
    if (soalTerpakai.has(kunci)) { dilewati++; continue; }
    soalTerpakai.add(kunci);
    tambahan.push({ ...q, id: idTempel(`m_${Date.now()}`, idTerpakai) });
  }
  return { items: [...tujuan, ...tambahan], baru: tambahan.length, dilewati };
}

/**
 * Satu baris hafalan dikenali dari paket + surah + rentang ayatnya.
 * id WAJIB dibuat baru: kunci tabel `spmb_hafalan_questions` adalah `id` seorang diri
 * (rubrik & math keys oleh `id + lembaga`), jadi id lembaga sumber akan menabrak baris
 * lembaga itu sendiri.
 */
export function gabungHafalan(
  sumber: SpmbHafalanQuestion[],
  tujuan: SpmbHafalanQuestion[],
  lembaga: string
): HasilSalin<SpmbHafalanQuestion> {
  const sudah = new Set(tujuan.map(kunciPaketHafalan));
  const idTerpakai = new Set(tujuan.map(h => h.id));
  const tambahan: SpmbHafalanQuestion[] = [];
  let dilewati = 0;
  for (const h of sumber) {
    const kunci = kunciPaketHafalan(h);
    if (sudah.has(kunci)) { dilewati++; continue; }
    sudah.add(kunci);
    tambahan.push({ ...h, id: idTempel(`hafalan_${lembaga.toLowerCase()}_${Date.now()}`, idTerpakai) });
  }
  return { items: [...tujuan, ...tambahan], baru: tambahan.length, dilewati };
}

// ── Database Sync Services ──

export async function fetchSpmbTestConfig(): Promise<SpmbTestConfig> {
  const defaults: SpmbTestConfig = {
    rubrik: {
      TKTA: getDefaultRubrikForLembaga(TKTA),
      SDITA: getDefaultRubrikForLembaga('SDITA'),
      SMPITA: getDefaultRubrikForLembaga('SMPITA'),
      SMAITA: getDefaultRubrikForLembaga('SMAITA'),
      MTA: getDefaultRubrikForLembaga('MTA'),
    },
    mathQuestions: {
      TKTA: getDefaultMathQuestions(TKTA),
      SDITA: getDefaultMathQuestions('SDITA'),
      SMPITA: getDefaultMathQuestions('SMPITA'),
      SMAITA: getDefaultMathQuestions('SMAITA'),
      MTA: getDefaultMathQuestions('MTA'),
    },
    hafalanQuestions: {
      TKTA: getDefaultHafalanQuestions(TKTA),
      SDITA: getDefaultHafalanQuestions('SDITA'),
      SMPITA: getDefaultHafalanQuestions('SMPITA'),
      SMAITA: getDefaultHafalanQuestions('SMAITA'),
      MTA: getDefaultHafalanQuestions('MTA'),
    },
    updatedAt: new Date().toISOString()
  };

  try {
    const res = await fetch(`${D1_BASE_URL}/api/spmb-config`);
    if (res.ok) {
      const json = await res.json();
      if (json?.ok && json?.data) {
        const d = json.data;
        const normalisasiRubrikLembaga = (cfg?: LembagaRubrikConfig, def?: LembagaRubrikConfig): LembagaRubrikConfig => {
          const target = cfg || def || { anak: [], ortu: [] };
          const normalisasiList = (list: RubrikItem[], cat: 'anak' | 'ortu') =>
            (list || []).map(it => ({
              ...it,
              panduan: it.panduan || getPertanyaanWawancara(cat, it.name, it.id) || '',
            }));
          return {
            anak: normalisasiList(target.anak, 'anak'),
            ortu: normalisasiList(target.ortu, 'ortu'),
          };
        };

        return {
          rubrik: {
            TKTA: normalisasiRubrikLembaga(d.rubrik?.TKTA, defaults.rubrik.TKTA),
            SDITA: normalisasiRubrikLembaga(d.rubrik?.SDITA, defaults.rubrik.SDITA),
            SMPITA: normalisasiRubrikLembaga(d.rubrik?.SMPITA, defaults.rubrik.SMPITA),
            SMAITA: normalisasiRubrikLembaga(d.rubrik?.SMAITA, defaults.rubrik.SMAITA),
            MTA: normalisasiRubrikLembaga(d.rubrik?.MTA, defaults.rubrik.MTA),
          },
          mathQuestions: {
            TKTA: d.mathQuestions?.TKTA || defaults.mathQuestions.TKTA,
            SDITA: d.mathQuestions?.SDITA || defaults.mathQuestions.SDITA,
            SMPITA: d.mathQuestions?.SMPITA || defaults.mathQuestions.SMPITA,
            SMAITA: d.mathQuestions?.SMAITA || defaults.mathQuestions.SMAITA,
            MTA: d.mathQuestions?.MTA || defaults.mathQuestions.MTA,
          },
          hafalanQuestions: {
            TKTA: d.hafalanQuestions?.TKTA || defaults.hafalanQuestions.TKTA,
            SDITA: d.hafalanQuestions?.SDITA || defaults.hafalanQuestions.SDITA,
            SMPITA: d.hafalanQuestions?.SMPITA || defaults.hafalanQuestions.SMPITA,
            SMAITA: d.hafalanQuestions?.SMAITA || defaults.hafalanQuestions.SMAITA,
            MTA: d.hafalanQuestions?.MTA || defaults.hafalanQuestions.MTA,
          },
          updatedAt: d.updatedAt || defaults.updatedAt,
        };
      }
    }
  } catch (err) {
    console.error('Gagal mengambil spmb-config dari D1, gunakan default:', err);
  }

  return defaults;
}

// Simpan satu lembaga sekaligus (bulk replace): tambah, ubah, dan hapus item
// semuanya diterapkan karena Worker mengganti seluruh baris lembaga ini.
// Galat dari Worker ikut dilempar supaya modal bisa menampilkannya.
async function putSpmbConfigBulk(path: string, lembaga: string, items: any[]): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(
    `${D1_BASE_URL}/api/spmb-config/${path}?lembaga=${encodeURIComponent(lembaga)}`,
    { method: 'PUT', headers, body: JSON.stringify({ items }) }
  );
  if (!res.ok) {
    const detail = await res.json().catch(() => null);
    throw new Error(detail?.error || `HTTP ${res.status}`);
  }
}

export async function saveSpmbRubrikConfig(lembaga: string, config: LembagaRubrikConfig): Promise<void> {
  // GET menyusun daftar dari kolom order_no, jadi urutan layar yang jadi patokan:
  // tanpa penomoran ulang, hasil tukar posisi di modal akan balik seperti semula
  // setelah halaman dimuat ulang.
  const beriNomor = (list: RubrikItem[]) => list.map((item, idx) => ({ ...item, order: idx + 1 }));
  await putSpmbConfigBulk('rubrik', lembaga, [...beriNomor(config.anak), ...beriNomor(config.ortu)]);
}

export async function saveSpmbMathQuestions(lembaga: string, questions: SpmbMathQuestion[]): Promise<void> {
  await putSpmbConfigBulk('math', lembaga, questions);
}

export async function saveSpmbHafalanQuestions(lembaga: string, questions: SpmbHafalanQuestion[]): Promise<void> {
  // Kolom `urutan` (migrasi D1 056) yang dibaca GET, jadi posisi di layar yang dikirim.
  await putSpmbConfigBulk('hafalan', lembaga, questions.map((item, idx) => ({ ...item, urutan: idx + 1 })));
}

export async function resetSpmbConfigToDefault(lembaga: string): Promise<void> {
  // Worker menolak daftar kosong, jadi kelompok tanpa tes tulis (TK) hanya menimpa rubrik.
  const math = getDefaultMathQuestions(lembaga);
  const hafalan = getDefaultHafalanQuestions(lembaga);
  await Promise.all([
    saveSpmbRubrikConfig(lembaga, getDefaultRubrikForLembaga(lembaga)),
    ...(math.length ? [saveSpmbMathQuestions(lembaga, math)] : []),
    ...(hafalan.length ? [saveSpmbHafalanQuestions(lembaga, hafalan)] : []),
  ]);
}

// Ambil daftar tugas hafalan (dipakai untuk menyusun redaksi pesan WA per lembaga & tipe santri).
export async function fetchSpmbTugasHafalan(): Promise<SpmbTugasHafalan[]> {
  try {
    const res = await fetch(`${D1_BASE_URL}/api/spmb-tugas-hafalan`, {
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json?.data) ? json.data : [];
  } catch (err) {
    console.warn('Gagal memuat tugas hafalan SPMB:', err);
    return [];
  }
}
