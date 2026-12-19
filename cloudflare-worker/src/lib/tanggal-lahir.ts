/**
 * lib/tanggal-lahir.ts
 *
 * Sumber tunggal aturan tanggal lahir santri: normalisasi format, turunan dari
 * NIK, dan pembersihan tempat lahir yang ikut menyerap tanggal.
 *
 * NIK adalah dokumen identitas resmi, jadi bila NIK valid (16 digit dan
 * tanggalnya nyata) tanggal lahir turunannya yang dipakai. Ini menutup akar
 * masalah data ortu vs SiPAKSa: satu baris menyimpan tanggal salah (salah hari
 * atau salah bulan) sementara NIK dan data ortu memakai tanggal yang benar.
 */

const NAMA_BULAN: Record<string, number> = {
  januari: 1, jan: 1, january: 1,
  februari: 2, feb: 2, february: 2,
  maret: 3, mar: 3, march: 3,
  april: 4, apr: 4,
  mei: 5, may: 5,
  juni: 6, jun: 6, june: 6,
  juli: 7, jul: 7, july: 7,
  agustus: 8, agt: 8, agu: 8, aug: 8, august: 8,
  september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, oct: 10, october: 10,
  november: 11, nov: 11,
  desember: 12, des: 12, dec: 12, december: 12,
};

function isoDariYmd(tahun: unknown, bulan: unknown, hari: unknown): string | null {
  const y = Number(tahun);
  const m = Number(bulan);
  const d = Number(hari);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Tanggal lahir ISO (YYYY-MM-DD) yang dikodekan NIK, atau null bila NIK tidak sah. */
export function tanggalLahirDariNik(nik: unknown): string | null {
  if (nik == null) return null;
  const digit = String(nik).replace(/\D/g, '');
  if (digit.length !== 16) return null;

  let hari = Number(digit.slice(6, 8));
  if (hari > 40) hari -= 40;
  const bulan = Number(digit.slice(8, 10));
  const duaDigitTahun = Number(digit.slice(10, 12));
  if (hari < 1 || hari > 31 || bulan < 1 || bulan > 12) return null;
  const tahun = duaDigitTahun <= 30 ? 2000 + duaDigitTahun : 1900 + duaDigitTahun;
  return isoDariYmd(tahun, bulan, hari);
}

/** Normalisasi berbagai format tanggal lahir ke ISO; null bila tidak dikenali. */
export function normalisasiTanggalLahir(raw: unknown): string | null {
  if (raw == null) return null;
  const teks = String(raw).trim();
  if (!teks || /^(null|undefined|nan|-)$/i.test(teks)) return null;

  let m = teks.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (m) return isoDariYmd(m[1], m[2], m[3]);

  m = teks.match(/^(\d{4})[\/](\d{1,2})[\/](\d{1,2})$/);
  if (m) return isoDariYmd(m[1], m[2], m[3]);

  m = teks.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return isoDariYmd(m[3], m[2], m[1]);

  m = teks.match(/^(\d{1,2})[\s\-.]+([A-Za-z]+)\.?[\s\-]+(\d{4})$/);
  if (m) {
    const bulan = NAMA_BULAN[m[2].toLowerCase()];
    if (bulan) return isoDariYmd(m[3], bulan, m[1]);
  }

  m = teks.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return isoDariYmd(m[1], m[2], m[3]);

  return null;
}

/**
 * Buang tanggal yang menempel di ujung tempat lahir, mis. "PANGKALPINANG, 17 Jun
 * 2011" → "PANGKALPINANG". Hanya bagian setelah koma terakhir yang benar-benar
 * terbaca sebagai tanggal yang dibuang, jadi nama tempat biasa tidak berubah.
 */
export function rapikanTempatLahir(raw: unknown): string | null {
  if (raw == null) return null;
  let teks = String(raw).replace(/\s+/g, ' ').trim();
  if (!teks || /^(null|undefined|nan|-)$/i.test(teks)) return null;

  const koma = teks.lastIndexOf(',');
  if (koma > 0) {
    const ekor = teks.slice(koma + 1).trim();
    if (normalisasiTanggalLahir(ekor)) {
      teks = teks.slice(0, koma).trim();
    }
  }
  return teks || null;
}

/**
 * Tanggal lahir yang konsisten untuk disimpan: turunan NIK bila NIK valid
 * (otoritatif), selain itu hasil normalisasi format, dan bila format tak
 * dikenali nilai aslinya dipertahankan agar data tidak hilang.
 */
export function selaraskanTanggalLahir(tanggalLahir: unknown, nik: unknown): string | null {
  const dariNik = tanggalLahirDariNik(nik);
  if (dariNik) return dariNik;

  const dinormalisasi = normalisasiTanggalLahir(tanggalLahir);
  if (dinormalisasi) return dinormalisasi;

  if (tanggalLahir == null) return null;
  const mentah = String(tanggalLahir).trim();
  if (!mentah || /^(null|undefined|nan|-)$/i.test(mentah)) return null;
  return mentah;
}

/**
 * Tanggal lahir untuk isian manusia pada satu santri (dialog Edit Data Santri,
 * biodata wali): tanggal yang diketik dan terbaca sah disimpan apa adanya,
 * walaupun berbeda dari turunan NIK — tanpa ini ketikan selalu balik ke
 * tanggal NIK dan admin mengira fieldnya rusak.
 *
 * NIK baru dipakai sebagai pengisi bila isian kosong atau tidak terbaca sebagai
 * tanggal. Jalur non-manusia (import massal, bulk-upsert, Sync Hijrah) tetap
 * memakai selaraskanTanggalLahir agar NIK otoritatif di sana.
 */
export function tanggalLahirDariIsianManual(isian: unknown, nik: unknown): string | null {
  return normalisasiTanggalLahir(isian) ?? selaraskanTanggalLahir(isian, nik);
}

/**
 * Patokan tanggal lahir untuk Sync Hijrah (keputusan user 2026-12-19): field
 * `tanggal_lahir` milik Hijrah yang disimpan, karena NIK dan biodata anak
 * bersumber dari Hijrah. Urutannya Hijrah → nilai yang sudah ada di D1 →
 * hitungan NIK. Selama Hijrah punya tanggal, koreksi manual di SiPAKSa akan
 * kembali diselaraskan ke Hijrah pada sync berikutnya.
 */
export function tanggalLahirHasilSync(
  hijrah: unknown,
  tersimpan: unknown,
  nik: unknown
): string | null {
  return normalisasiTanggalLahir(hijrah)
    ?? normalisasiTanggalLahir(tersimpan)
    ?? tanggalLahirDariNik(nik);
}

/** Cermin persis AccountService.formatIndoDateToNumeric di frontend. */
export function formatIndoDateToNumeric(dateStr: string): string {
  if (!dateStr) return '123456';
  const clean = dateStr.toLowerCase().trim();

  if (/^\d+$/.test(clean)) {
    return clean.length >= 6 ? clean : clean.padEnd(6, '0');
  }

  const months: Record<string, string> = {
    januari: '01', jan: '01',
    februari: '02', feb: '02',
    maret: '03', mar: '03',
    april: '04', apr: '04',
    mei: '05',
    juni: '06', jun: '06',
    juli: '07', jul: '07',
    agustus: '08', agt: '08', agu: '08',
    september: '09', sep: '09',
    oktober: '10', okt: '10',
    november: '11', nov: '11',
    desember: '12', des: '12',
  };

  const parts = clean.split(/[\s\-/,]+/).filter((p) => p.length > 0);
  if (parts.length < 3) return clean.replace(/[^0-9]/g, '') || '123456';

  let d = parts[0].padStart(2, '0');
  let m = '01';
  let y = parts[2];

  for (const [name, num] of Object.entries(months)) {
    if (parts[1].includes(name)) {
      m = num;
      break;
    }
  }

  if (m === '01' && /^\d{1,2}$/.test(parts[1])) {
    m = parts[1].padStart(2, '0');
  }

  if (parts[0].length === 4) {
    y = parts[0];
    d = parts[2].padStart(2, '0');
  }

  const result = `${d}${m}${y}`;
  const numericResult = result.replace(/[^0-9]/g, '');
  return numericResult.length >= 6 ? numericResult : numericResult.padEnd(6, '0');
}

/** Cocokkan TTL yang diketik wali dengan tanggal tersimpan atau turunan NIK. */
export function tanggalLahirCocokUntukWali(
  s: { tanggalLahir?: unknown; nik?: unknown },
  ttlNumeric: string
): boolean {
  const tanggalTersimpan = s.tanggalLahir
    ? formatIndoDateToNumeric(String(s.tanggalLahir))
    : '';
  if (tanggalTersimpan && tanggalTersimpan === ttlNumeric) return true;
  const dariNik = tanggalLahirDariNik(s.nik);
  return !!dariNik && formatIndoDateToNumeric(dariNik) === ttlNumeric;
}
