/**
 * Petunjuk format dinamis untuk field login wali: identitas (No. HP / ID Santri /
 * NIS / NISN) dan tanggal lahir (hh/bb/tttt). Pesan mengikuti format yang benar-
 * benar diterima saat login (lihat loginWaliBySantriId + Worker waliLoginLinks).
 */
import { tanggalLahirLengkap } from './tanggalLahirInput.ts';

export type NadaPetunjuk = 'netral' | 'valid' | 'peringatan';

export interface PetunjukFormat {
  nada: NadaPetunjuk;
  pesan: string;
}

export type JenisIdentitasLogin = 'hp' | 'id_santri' | 'nis' | 'nisn' | 'kosong' | 'proses' | 'tidak_dikenal';

const BULAN_INDONESIA = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const POLA_ID_SANTRI = /^\d{2}[.\-\s]\d{2}[.\-\s]\d{3}$/;
const POLA_NIS = /^\d{4}[.\-\s]\d{2}[.\-\s]\d{4}$/;
const POLA_ANGKA_POLOS = /^\d{7}$/;
const POLA_NISN = /^\d{10}$/;
const POLA_HANYA_PEMISAH_ANGKA = /^[0-9.\-\s]+$/;

function normalisasiNomorHp(raw: string): string {
  const digit = String(raw ?? '').replace(/[^\d]/g, '');
  if (digit.startsWith('62')) return `0${digit.slice(2)}`;
  if (digit.startsWith('8')) return `0${digit}`;
  return digit;
}

export function jenisIdentitasLogin(raw: string): JenisIdentitasLogin {
  const teks = String(raw ?? '').trim();
  if (!teks) return 'kosong';
  if (/[a-zA-Z]/.test(teks)) return 'tidak_dikenal';
  if (POLA_ID_SANTRI.test(teks) || POLA_ANGKA_POLOS.test(teks)) return 'id_santri';
  if (POLA_NIS.test(teks)) return 'nis';
  if (/^08\d{6,}$/.test(normalisasiNomorHp(teks))) return 'hp';
  if (POLA_NISN.test(teks)) return 'nisn';
  const digit = teks.replace(/\D/g, '');
  if (POLA_HANYA_PEMISAH_ANGKA.test(teks) && digit.length > 0 && digit.length < 10) return 'proses';
  return 'tidak_dikenal';
}

export function petunjukIdentitasSantri(raw: string): PetunjukFormat {
  const jenis = jenisIdentitasLogin(raw);
  switch (jenis) {
    case 'kosong':
      return {
        nada: 'netral',
        pesan: 'Format: No. HP (08… / 62…), ID Santri (YY.LL.NNN, mis. 26.03.025), NIS (2223.03.0029), atau NISN (10 digit).',
      };
    case 'proses':
      return {
        nada: 'netral',
        pesan: 'Lanjutkan mengetik — contoh format: ID Santri 26.03.025, NIS 2223.03.0029, NISN 0114621862, No. HP 0812….',
      };
    case 'hp':
      return { nada: 'valid', pesan: 'Format No. HP sesuai (08… atau 62…).' };
    case 'id_santri':
      return { nada: 'valid', pesan: 'Format ID Santri sesuai: YY.LL.NNN (contoh 26.03.025).' };
    case 'nis':
      return { nada: 'valid', pesan: 'Format NIS sesuai: TTTT.LL.NNNN (contoh 2223.03.0029).' };
    case 'nisn':
      return { nada: 'valid', pesan: 'Format NISN sesuai: 10 digit angka (contoh 0114621862).' };
    default:
      return {
        nada: 'peringatan',
        pesan: 'Format belum sesuai. Gunakan ID Santri 26.03.025, NIS 2223.03.0029, NISN 0114621862, atau No. HP 08… / 62….',
      };
  }
}

export function formatTanggalIndonesia(value: string): string {
  const match = String(value ?? '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match || !tanggalLahirLengkap(value)) return '';
  const hari = Number(match[1]);
  const bulan = Number(match[2]);
  const tahun = match[3];
  return `${hari} ${BULAN_INDONESIA[bulan - 1]} ${tahun}`;
}

export function petunjukTanggalLahirLogin(value: string): PetunjukFormat {
  const teks = String(value ?? '').trim();
  if (!teks) {
    return {
      nada: 'netral',
      pesan: 'Ketik 8 angka tanpa garis miring, mis. 07092010 → otomatis menjadi 07/09/2010 (hari/bulan/tahun).',
    };
  }
  if (teks.length < 10) {
    return {
      nada: 'netral',
      pesan: 'Lanjutkan mengetik angka — urutan hari/bulan/tahun, mis. 07092010 → 07/09/2010.',
    };
  }
  if (tanggalLahirLengkap(teks)) {
    return {
      nada: 'valid',
      pesan: `Format tanggal sesuai: ${teks} (${formatTanggalIndonesia(teks)}).`,
    };
  }
  return {
    nada: 'peringatan',
    pesan: 'Tanggal tidak valid. Urutan hari/bulan/tahun, mis. 07/09/2010 untuk 7 September 2010.',
  };
}
