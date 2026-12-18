/**
 * scratch/piket-autofill-status.check.ts
 *
 * Bukti bahwa autofill Piket Umum TIDAK lagi menyeret kolom `status` dari pekan
 * sebelumnya. Sumbernya sengaja diisi status 'Selesai' dan 'Tidak Hadir'; kalau
 * kode masih menyalinnya, baris 2026-11-09 ada yang lahir bukan 'Belum'.
 *
 * Jalankan: npm run check:piket-autofill-status
 */
import { isiPiketMendatang } from '../cloudflare-worker/src/routes/piket-umum';

const KOLOM_SISIP = [
  'id', 'area_id', 'area_nama', 'area_group', 'no_urut', 'nama_tugas',
  'santri_id', 'nama_santri', 'kelas', 'status', 'tanggal', 'hari',
  'catatan', 'created_at', 'updated_at',
];
const STATUS = KOLOM_SISIP.indexOf('status');
const SANTRI = KOLOM_SISIP.indexOf('santri_id');

const BARIS_SUMBER = [
  {
    area_id: 'a1', area_nama: 'Area Satu', area_group: 'area1', no_urut: 1,
    nama_tugas: 'Menyapu', santri_id: 'nis_1', nama_santri: 'Ahmad', kelas: '7A',
    status: 'Selesai', catatan: '[{"id":"nis_1","nama":"Ahmad","kelas":"7A"}]',
  },
  {
    area_id: 'a2', area_nama: 'Area Dua', area_group: 'area2', no_urut: 1,
    nama_tugas: 'Menghapus papan', santri_id: 'nis_2', nama_santri: 'Bilal', kelas: '8B',
    status: 'Tidak Hadir', catatan: '[{"id":"nis_2","nama":"Bilal","kelas":"8B"}]',
  },
];

const sisip: unknown[][] = [];

const jawab = (teks: string): unknown => {
  if (teks.startsWith('CREATE')) return [];
  if (teks.includes('GROUP BY tanggal ORDER BY n DESC')) return [{ tanggal: '2026-11-02', n: 2 }];
  if (teks.includes('WHERE tanggal = ? AND')) return [{ n: BARIS_SUMBER.length }];
  if (teks.startsWith('SELECT COUNT')) return [{ n: 0 }];
  if (teks.includes('santri_id, nama_santri, kelas, catatan')) return BARIS_SUMBER;
  if (teks.startsWith('SELECT area_id')) {
    return BARIS_SUMBER.map(({ area_id, area_nama, area_group, no_urut, nama_tugas }) =>
      ({ area_id, area_nama, area_group, no_urut, nama_tugas }));
  }
  return [];
};

const env = {
  DB: {
    prepare(sql: string) {
      const teks = sql.replace(/\s+/g, ' ').trim();
      const rows = jawab(teks);
      let vals: unknown[] = [];
      const stmt = {
        bind(...v: unknown[]) { vals = v; return stmt; },
        async all() { return { results: rows }; },
        async first() { return (rows as unknown[])[0] ?? null; },
        async run() {
          if (teks.startsWith('INSERT')) {
            for (let i = 0; i < vals.length; i += KOLOM_SISIP.length) {
              sisip.push(vals.slice(i, i + KOLOM_SISIP.length));
            }
          }
          return { success: true };
        },
      };
      return stmt;
    },
  },
} as never;

let lulus = 0;
let gagal = 0;
const cek = (harus: boolean, label: string) => {
  if (harus) { lulus++; console.log(`  ok    ${label}`); }
  else { gagal++; console.log(`  GAGAL ${label}`); }
};

(async () => {
  const hasil = await isiPiketMendatang(env, '2026-11-09', 0);

  console.log('dibuat :', JSON.stringify(hasil.dibuat));
  console.log('sisa   :', JSON.stringify(hasil.sudah_ada));
  console.log('sisip  :', sisip.length, 'baris');
  if (sisip.length) console.log('status :', [...new Set(sisip.map((r) => r[STATUS]))].join(', '));

  cek(sisip.length === 2, 'autofill menyisip 2 baris untuk 2026-11-09');
  cek(hasil.dibuat[0]?.membawa === 2, 'kedua penugasan terbawa dari 2026-11-02');
  cek(
    BARIS_SUMBER.every((r) => r.status !== 'Belum'),
    'sumber memang bukan-Belum — tes ini menangkap regresi kalau kode kembali menyalin status'
  );
  cek(
    sisip.length > 0 && sisip.every((r) => r[STATUS] === 'Belum'),
    "setiap baris baru lahir dengan status 'Belum'"
  );
  cek(
    sisip.map((r) => r[SANTRI]).sort().join(',') === 'nis_1,nis_2',
    'penugasan santri tetap dibawa — yang dipotong hanya status'
  );

  console.log(`\n${lulus} lulus, ${gagal} gagal`);
  process.exit(gagal === 0 ? 0 : 1);
})();
