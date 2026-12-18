/**
 * Pembagian ruang pada tanda pengenal peserta.
 * Aturan disimpan per acara agar badge acara lain tidak ikut berubah.
 * Akhwat dibagi rata ke ruang yang tersedia sesuai urutan peserta;
 * kelompok khusus (mis. ibu dengan anak) dikumpulkan di satu ruang dan
 * akhwat sisanya dibagi rata ke ruang lain. Peserta lain (ikhwan) mendapat lokasi bersama.
 */
import type { PendaftaranRow, PesertaRow } from '@/types/kegiatanPanitia';

export interface AturanRuanganBadge {
  /** Jumlah ruang akhwat; nomor ruang 01..N mengikuti urutan peserta. */
  jumlahRuang: number;
  lokasiIkhwan: string;
  /** ID peserta akhwat yang dikumpulkan di satu ruang (mis. ibu dengan anak). */
  pesertaRuangKhusus?: readonly string[];
  /** Nomor ruang kelompok khusus; default 1. */
  nomorRuangKhusus?: number;
}

export type PenempatanBadge =
  | { jenis: 'ruang'; nomor: string }
  | { jenis: 'lokasi'; value: string };

/** Ibu dengan anak yang dikumpulkan di satu ruang (daftar peserta 2026-12-10). */
const IBU_DENGAN_ANAK: readonly string[] = [
  'psrt_061126be-9f3e-4650-8bac-03d3824d868e',
  'psrt_04fee50d-07f5-4047-a7d8-275805412488',
  'psrt_889eed49-52ab-425e-8a52-de21ad969899',
  'psrt_70a2484a-a4ec-4b74-baf4-77e808532fc1',
  'psrt_9caf29f9-29d5-4be8-9cae-7ecf7a882124',
  'psrt_b90f9c26-90f1-488b-b04a-cd0fa693bec3',
  'psrt_157df515-2cb4-41a0-8f67-1b228e370089',
  'psrt_ef7f6bc9-8435-4752-bd65-b06c647fc787',
  'psrt_9e0b8e6c-8278-4fe9-8ca2-382f3d241f81',
  'psrt_d29074e6-2606-4d4d-a27e-8dc8815a6438',
  'psrt_e849e720-3042-45b2-82a7-395ba976b2df',
  'psrt_73749fad-4684-41f3-a042-4dda9b883abb',
  'psrt_c6204975-e2a7-4d51-80ba-0ad497b394e5',
  'psrt_df9831e5-95ca-4526-a734-2732462cc530',
  'psrt_32e46637-569b-4c3e-bede-8fe676e7bc0b',
  'psrt_43172257-9cdb-4905-9ddf-1bd6dbaa474f',
  'psrt_7bba71aa-93f8-4405-a8d7-f38ed0c2c6fa',
  'psrt_daf7c226-2a25-4d39-974a-1eaabf7aa7d9',
  'psrt_5df30b0c-17a7-4389-9efb-85ee525bad55',
  'psrt_be1988de-1119-498b-87a5-5d2346200454',
  'psrt_ea44d943-c2cd-420e-8ab7-f810c4d6a31d',
  'psrt_8ab6155a-b072-4f3a-99e2-ae6ddef4cab4',
  'psrt_1a34e701-0af6-4066-84f8-f530c7d19c34',
  'psrt_28b9d7e6-23b3-4ae5-aace-0a20e44f3c23',
];

export const RUANGAN_BADGE_KEGIATAN: Record<string, AturanRuanganBadge> = {
  'workshop-kepengasuhan-2026': {
    jumlahRuang: 5,
    lokasiIkhwan: 'Masjid Thalabul Ilmi',
    pesertaRuangKhusus: IBU_DENGAN_ANAK,
    nomorRuangKhusus: 5,
  },
};

/** Nomor ruang dua digit: 1 → "01". */
export function nomorRuangAkhwat(nomor: number): string {
  return String(nomor).padStart(2, '0');
}

export function hitungPenempatan(
  aturan: AturanRuanganBadge,
  peserta: readonly PesertaRow[],
  pendaftaran: readonly PendaftaranRow[],
): Map<string, PenempatanBadge> {
  const hasil = new Map<string, PenempatanBadge>();
  if (aturan.jumlahRuang <= 0) return hasil;

  const jenisKelamin = new Map<string, string>();
  for (const row of pendaftaran) {
    if (row.peserta_id) jenisKelamin.set(row.peserta_id, row.jenis_kelamin);
  }

  const khusus = new Set(aturan.pesertaRuangKhusus ?? []);
  const akhwat = peserta.filter(row => jenisKelamin.get(row.id) === 'akhwat');
  const anggotaKhusus = akhwat.filter(row => khusus.has(row.id));
  const akhwatUmum = akhwat.filter(row => !khusus.has(row.id));
  const nomorKhusus = aturan.nomorRuangKhusus ?? 1;

  for (const row of anggotaKhusus) {
    hasil.set(row.id, { jenis: 'ruang', nomor: nomorRuangAkhwat(nomorKhusus) });
  }

  const ruangUmum: number[] = [];
  for (let i = 1; i <= aturan.jumlahRuang; i++) {
    if (anggotaKhusus.length === 0 || i !== nomorKhusus) ruangUmum.push(i);
  }

  if (ruangUmum.length === 0) {
    for (const row of akhwatUmum) {
      hasil.set(row.id, { jenis: 'ruang', nomor: nomorRuangAkhwat(nomorKhusus) });
    }
  } else {
    const dasar = Math.floor(akhwatUmum.length / ruangUmum.length);
    // Sisa pembagian diberikan ke ruang awal sehingga selisih maksimal satu orang.
    const sisa = akhwatUmum.length % ruangUmum.length;
    let indeks = 0;
    ruangUmum.forEach((nomor, i) => {
      const ukuran = dasar + (i < sisa ? 1 : 0);
      for (let n = 0; n < ukuran; n++) {
        const row = akhwatUmum[indeks++];
        if (row) {
          hasil.set(row.id, { jenis: 'ruang', nomor: nomorRuangAkhwat(nomor) });
        }
      }
    });
  }

  for (const row of peserta) {
    if (!hasil.has(row.id)) {
      hasil.set(row.id, { jenis: 'lokasi', value: aturan.lokasiIkhwan });
    }
  }
  return hasil;
}

export function penempatanPeserta(
  eventId: string,
  peserta: readonly PesertaRow[],
  pendaftaran: readonly PendaftaranRow[],
): Map<string, PenempatanBadge> {
  const aturan = RUANGAN_BADGE_KEGIATAN[eventId];
  if (!aturan) return new Map();
  return hitungPenempatan(aturan, peserta, pendaftaran);
}
