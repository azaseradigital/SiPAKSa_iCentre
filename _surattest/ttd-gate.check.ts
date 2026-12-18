// Cek gerbang unggah gambar TTD: hanya Super Admin & Kepala Sekolah.
// Jalankan: npx tsx _surattest/ttd-gate.check.ts
import { butuhAksesTtdSurat } from '../cloudflare-worker/src/routes/surat-access';

const env = (rows: Array<{ role: string | null; position: string | null }>) => ({
  DB: {
    prepare: () => {
      const stmt: any = { all: async () => ({ results: rows }) };
      stmt.bind = () => stmt;
      return stmt;
    },
  },
}) as any;

const user = (role: string | null, email: string) => ({ uid: `u-${email}`, email, role }) as any;

const kasus: Array<[string, any, any, number]> = [
  ['TU', env([{ role: 'tu', position: 'TU' }]), user('tu', 'tu@icentre.id'), 403],
  ['Pengurus Yayasan', env([{ role: 'pengurus_yayasan', position: 'Pengurus Yayasan' }]), user('pengurus_yayasan', 'yayasan@icentre.id'), 403],
  ['Penguji', env([{ role: 'penguji_tahsin', position: 'Guru Tahfizh' }]), user('penguji_tahsin', 'guru@icentre.id'), 403],
  ['Super Admin', env([{ role: 'super_admin', position: 'Super Admin' }]), user('super_admin', 'sa@icentre.id'), 200],
  ['Kepala Sekolah', env([{ role: 'kepala_sekolah', position: 'Kepala Sekolah' }]), user('kepala_sekolah', 'kepsek@icentre.id'), 200],
  ['Kepsek via posisi', env([{ role: 'guru', position: 'Kepala Sekolah' }]), user(null, 'kepsek2@icentre.id'), 200],
  ['Anonim', env([]), null, 401],
];

(async () => {
  let gagal = 0;
  for (const [nama, e, u, harap] of kasus) {
    const izin = await butuhAksesTtdSurat(e, u);
    const status = izin.ok ? 200 : izin.status;
    const tanda = status === harap ? 'OK ' : 'SALAH';
    if (status !== harap) gagal++;
    console.log(`${tanda} ${nama}: ${status} (harapan ${harap})${izin.ok ? '' : ` — ${izin.message}`}`);
  }

  // jalur UNDUH SURAT milik TU: generator memanggil GET /api/surat/ttd (view).
  // Kalau GET ikut dikunci, surat TU keluar tanpa tanda tangan.
  const { listTtdSurat } = await import('../cloudflare-worker/src/routes/surat-ttd');
  const baca = async (rows: any[], u: any) => {
    const res = await listTtdSurat(env(rows), new Headers(), u);
    return res.status;
  };
  const kasusBaca: Array<[string, any, any, number]> = [
    ['GET gambar TTD oleh TU', [{ role: 'tu', position: 'TU' }], user('tu', 'tu@icentre.id'), 200],
    ['GET gambar TTD oleh Kepsek', [{ role: 'kepala_sekolah', position: 'Kepala Sekolah' }], user('kepala_sekolah', 'ks@icentre.id'), 200],
    ['GET gambar TTD oleh Penguji (bukan pemegang surat)', [{ role: 'guru_tahfidz', position: 'Penguji Tahsin' }], user('guru_tahfidz', 'g@icentre.id'), 403],
  ];
  for (const [nama, rows, u, harap] of kasusBaca) {
    const status = await baca(rows, u);
    const tanda = status === harap ? 'OK ' : 'SALAH';
    if (status !== harap) gagal++;
    console.log(`${tanda} ${nama}: ${status} (harapan ${harap})`);
  }

  console.log(gagal === 0 ? '\nsemua kasus lolos' : `\n${gagal} kasus gagal`);
  process.exit(gagal === 0 ? 0 : 1);
})();
