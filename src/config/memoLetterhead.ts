/**
 * memoLetterhead.ts — kop surat memo per lembaga (sumber tunggal).
 *
 * Kenapa file ini ada:
 * Kop surat memo TIDAK boleh lagi satu teks tetap untuk semua memo. Lembaga
 * pembuat memo (MTA / SDITA / SMPITA / SMAITA / PPAK) harus memakai kop
 * lembaganya sendiri, dan kop itu yang tampil di:
 *   1. pratinjau kertas pada form memo        (MemoFormPage)
 *   2. PDF dari form memo                     (MemoFormPage.generatePDF)
 *   3. PDF dari daftar memo                   (MemoListPage.generatePDF)
 *   4. inbox "Memo untuk Yayasan"             (MemoYayasanPage)
 *   5. unduhan PDF inbox                      (services/memoPdfService)
 *
 * Nilai `institution` pada akun/staf bisa berupa gabungan beberapa lembaga
 * ("MTA, SMPITA, SMAITA"), karena itu parsing dilakukan per-token.
 *
 * Catatan teks: baris identitas tiap lembaga diambil dari daftar nama resmi yang
 * sudah dipakai modul lain (INSTITUTION_FULL_NAMES pada ekspor statistik Tahfizh).
 * E-mail resmi hanya diketahui untuk MTA (mtaattauhid@gmail.com); untuk lembaga
 * lain kop cukup menampilkan telepon pondok dan bisa disunting pemohon memo lewat
 * panel "Kop Surat Lembaga" pada form — hasilnya tersimpan per memo (field
 * `letterhead`) sehingga tidak mengubah kop lembaga lain.
 */

export type MemoInstitutionCode = 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA' | 'PPAK';

export interface MemoLetterhead {
  /** Kode lembaga pemilik kop */
  institution: string;
  line1: string;
  line2: string;
  /** Nama lembaga di bawah nama pondok */
  line3: string;
  address: string;
  contact: string;
  bismillah: string;
  /** Judul default bila memo tidak mengisi document_title */
  titleFallback: string;
}

const PONDOK = {
  line1: 'PONDOK PESANTREN',
  line2: 'ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG',
  address:
    'Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang Kota Pangkalpinang',
  phoneOnly: 'Telp. 0852-6868-0049',
  bismillah: 'Bismillahirrahmanirrahim',
  titleFallback: 'MEMO INTERNAL',
} as const;

const build = (institution: MemoInstitutionCode, line3: string, contact: string): MemoLetterhead => ({
  institution,
  line1: PONDOK.line1,
  line2: PONDOK.line2,
  line3,
  address: PONDOK.address,
  contact,
  bismillah: PONDOK.bismillah,
  titleFallback: PONDOK.titleFallback,
});

export const MEMO_LETTERHEADS: Record<MemoInstitutionCode, MemoLetterhead> = {
  MTA: build(
    'MTA',
    'Ma’had Tahfizh Al Qur’an At Tauhid',
    'Telp. 0852-6868-0049 E-mail : mtaattauhid@gmail.com'
  ),
  SDITA: build('SDITA', 'SD Islam Tahfizh Al-Qur’an At-Tauhid', PONDOK.phoneOnly),
  SMPITA: build('SMPITA', 'SMP Islam Tahfizh Al-Qur’an At-Tauhid', PONDOK.phoneOnly),
  SMAITA: build('SMAITA', 'SMA Islam Tahfizh Al-Qur’an At-Tauhid', PONDOK.phoneOnly),
  PPAK: build('PPAK', 'Program Pembinaan Al-Qur’an Keluarga (PPAK)', PONDOK.phoneOnly),
};

/** Kode yang bisa dipilih pada form memo. */
export const MEMO_INSTITUTION_OPTIONS: { code: MemoInstitutionCode; label: string }[] = [
  { code: 'MTA', label: 'MTA — Ma’had Tahfizh Al Qur’an At Tauhid' },
  { code: 'SDITA', label: 'SDITA — SD Islam Tahfizh Al-Qur’an At-Tauhid' },
  { code: 'SMPITA', label: 'SMPITA — SMP Islam Tahfizh Al-Qur’an At-Tauhid' },
  { code: 'SMAITA', label: 'SMAITA — SMA Islam Tahfizh Al-Qur’an At-Tauhid' },
  { code: 'PPAK', label: 'PPAK — Program Pembinaan Al-Qur’an Keluarga' },
];

const CODES: MemoInstitutionCode[] = ['SDITA', 'SMPITA', 'SMAITA', 'MTA', 'PPAK'];

/** Memo lama (sebelum kop per lembaga) dibuat oleh MTA — dipakai sebagai fallback. */
export const LEGACY_MEMO_INSTITUTION: MemoInstitutionCode = 'MTA';

/**
 * Kenali satu tulisan lembaga → kode baku. `null` bila bukan nama lembaga
 * (mis. "Yayasan", "Pondok Pesantren", atau jabatan bebas).
 */
export const classifyInstitutionToken = (raw?: string | null): MemoInstitutionCode | null => {
  const compact = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!compact) return null;
  const exact = CODES.find(c => c === compact);
  if (exact) return exact;
  // Urutan pengecekan penting: awalan SMP/SMA dicek lebih dulu, lalu MTA dan
  // PPAK melalui bentuk panjangnya.
  if (compact.startsWith('SMP')) return 'SMPITA';
  if (compact.startsWith('SMA')) return 'SMAITA';
  if (compact.startsWith('SD')) return 'SDITA';
  if (compact.startsWith('MTA')) return 'MTA';
  if (compact.startsWith('PPAK')) return 'PPAK';
  if (compact.startsWith('MAHADTAHFIZH') || compact.startsWith('MANZHUDAH') || compact.startsWith('MANZHOOMAH')) return 'MTA';
  return null;
};

/**
 * Ambil daftar kode lembaga dari nilai mentah (string gabungan koma/garis miring
 * atau array). Hasil unik & mengikuti urutan kemunculan.
 */
export const normalizeInstitutionCodes = (
  raw?: string | string[] | null
): MemoInstitutionCode[] => {
  const parts = Array.isArray(raw) ? raw : String(raw ?? '').split(/[,/;|]+/);
  const out: MemoInstitutionCode[] = [];
  parts.forEach(p => {
    const code = classifyInstitutionToken(p);
    if (code && !out.includes(code)) out.push(code);
  });
  return out;
};

/** Kop untuk satu kode/teks lembaga; tidak dikenal → kop MTA (default pondok lama). */
export const getMemoLetterhead = (institution?: string | null): MemoLetterhead => {
  const [code] = normalizeInstitutionCodes(institution);
  return MEMO_LETTERHEADS[code ?? LEGACY_MEMO_INSTITUTION];
};

/** Kode lembaga pemilik memo (memo lama tanpa field → MTA). */
export const getMemoInstitutionCode = (
  memo?: { institution?: string | null } | null
): MemoInstitutionCode => {
  const [code] = normalizeInstitutionCodes(memo?.institution);
  return code ?? LEGACY_MEMO_INSTITUTION;
};

/**
 * Kop final sebuah memo = kop lembaga + isian yang disimpan pada memo itu
 * (hasil suntingan pemohon memo). Kolom kosong pada `memo.letterhead` tidak
 * menimpa default, supaya memo lama tetap tampil lengkap.
 */
export const resolveMemoLetterhead = (
  memo?: { institution?: string | null; letterhead?: Partial<MemoLetterhead> | null } | null
): MemoLetterhead => {
  const base = getMemoLetterhead(memo?.letterhead?.institution || memo?.institution);
  const pick = (value?: string, fallback?: string) => {
    const v = String(value ?? '').trim();
    return v || fallback || '';
  };
  const lh = memo?.letterhead ?? {};
  return {
    institution: base.institution,
    line1: pick(lh.line1, base.line1),
    line2: pick(lh.line2, base.line2),
    line3: pick(lh.line3, base.line3),
    address: pick(lh.address, base.address),
    contact: pick(lh.contact, base.contact),
    bismillah: pick(lh.bismillah, base.bismillah),
    titleFallback: pick(lh.titleFallback, base.titleFallback),
  };
};

/**
 * Kop sebuah memo TANPA field institution (memo lama sebelum kop per lembaga).
 * Dipakai hanya sebagai fallback — jangan menyalin konstanta ini ke halaman baru.
 */
export const LEGACY_MEMO_LETTERHEAD = MEMO_LETTERHEADS[LEGACY_MEMO_INSTITUTION];
