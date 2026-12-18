import { attendanceApi } from '@/services/sipaksaApi';
import { formatInstitution } from '@/lib/utils';

const STATUS_MAP: Record<'H' | 'S' | 'I' | 'A', 'Hadir' | 'Sakit' | 'Izin' | 'Alpa'> = {
  H: 'Hadir',
  S: 'Sakit',
  I: 'Izin',
  A: 'Alpa',
};

export const halaqahAktivitas = (sesi: 'pagi' | 'sore') =>
  sesi === 'pagi' ? 'Halaqah' : 'Halaqah Sore';

export interface HalaqahPresensiMurid {
  id: string;
  nama: string;
  kelas?: string;
  tingkat?: string;
  dormitory?: string;
}

/**
 * Mirror presensi halaqah (Halaqah Saya) ke tabel absensi agar ikut Rekap
 * Absensi Santri. Sesi pagi memakai id format lama `{tanggal}_Halaqah_{nama}`
 * sehingga menyatu dengan riwayat; sesi sore memakai aktivitas 'Halaqah Sore'
 * agar tidak menimpa baris pagi santri yang sama.
 * Mengembalikan jumlah baris yang gagal terkirim.
 */
export async function mirrorHalaqahPresensi(
  entries: { student: HalaqahPresensiMurid; code: string; jam?: string }[],
  opts: { tanggal: string; sesi: 'pagi' | 'sore'; guru: string; jam?: string },
): Promise<number> {
  const aktivitas = halaqahAktivitas(opts.sesi);
  const records = entries
    .filter(e => STATUS_MAP[e.code as keyof typeof STATUS_MAP])
    .map(e => {
      const status = STATUS_MAP[e.code as keyof typeof STATUS_MAP];
      return {
        id: `${opts.tanggal}_${aktivitas}_${e.student.nama}`,
        studentId: e.student.id,
        namaSantri: e.student.nama,
        status,
        tanggal: opts.tanggal,
        aktivitas,
        kelas: e.student.kelas,
        lembaga: formatInstitution(e.student.tingkat || ''),
        dormitory: e.student.dormitory,
        guruHalaqah: opts.guru,
        jamMasuk: status === 'Hadir' ? (e.jam ?? opts.jam ?? null) : null,
      };
    });
  if (records.length === 0) return 0;
  try {
    const res = await attendanceApi.bulkUpsert(records);
    return res.errors?.length ?? 0;
  } catch (err) {
    console.error('Gagal mengirim presensi halaqah ke rekap laporan:', err);
    return records.length;
  }
}
