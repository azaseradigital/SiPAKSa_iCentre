// Jalankan: npx tsx _keaktifantest/keaktifan-access.check.ts
// Gerbang tampilan menu "Keaktifan Guru Tahfizh" (src/lib/keaktifanAccess.ts).
import { getKeaktifanAccess } from '../src/lib/keaktifanAccess';

interface Harapan {
  allowed: boolean;
  pengelola: boolean;
  pengelolaSistem: boolean;
  kepsek: boolean;
  guru: boolean;
}

const kasus: Array<[string, any, Partial<Harapan>]> = [
  ['Super Admin (akun Kabid hari ini)', { role: 'super_admin', position: 'Super Admin' },
    { allowed: true, pengelola: true, pengelolaSistem: true, kepsek: false, guru: false }],
  ['Admin', { role: 'admin', position: 'Admin' }, { allowed: true, pengelolaSistem: true }],
  ['Kabid Tahfizh (bukan admin sistem)', { role: 'guru', position: 'Kabid Tahfizh' },
    { allowed: true, pengelola: true, pengelolaSistem: false, guru: false }],
  ['Kepala Sekolah', { role: 'kepala_sekolah', position: 'Kepala Sekolah' },
    { allowed: true, pengelola: true, kepsek: true, pengelolaSistem: false }],
  ['Guru Tahfizh', { role: 'guru_tahfidz', position: 'Guru Tahfizh' },
    { allowed: true, pengelola: false, guru: true }],
  ['Guru Tahfizh merangkap Kepsek', { role: 'guru_tahfidz', position: 'Guru Tahfizh', positions: ['Kepala Sekolah'] },
    { allowed: true, pengelola: true, kepsek: true, guru: false }],
  ['TU', { role: 'tu', position: 'TU' }, { allowed: false }],
  ['petugas_monitor (regresi suku kata "tu"/"tahfidz")', { role: 'petugas_monitor', position: 'Petugas Monitor' }, { allowed: false }],
  ['Musyrif asrama', { role: 'musyrif', position: 'Musyrif' }, { allowed: false }],
  ['Pengurus Yayasan', { role: 'pengurus_yayasan', position: 'Pengurus Yayasan' }, { allowed: false }],
  ['Wali santri', { role: 'ortu', position: 'Wali Santri' }, { allowed: false }],
  ['Guru biasa tanpa jabatan tahfizh', { role: 'guru', position: 'Wali Kelas' }, { allowed: false }],
];

let gagal = 0;
for (const [nama, ctx, harapan] of kasus) {
  const a = getKeaktifanAccess(ctx);
  for (const [kunci, harus] of Object.entries(harapan)) {
    const nyata = (a as any)[kunci];
    if (nyata !== harus) {
      gagal++;
      console.log(`SALAH ${nama}: ${kunci} = ${nyata}, harapan ${harus}`);
    }
  }
  console.log(`OK   ${nama.padEnd(45)} allowed=${a.allowed} pengelola=${a.pengelola} sistem=${a.pengelolaSistem} kepsek=${a.kepsek} guru=${a.guru}`);
}

console.log(gagal === 0 ? '\nsemua kasus lolos' : `\n${gagal} kasus GAGAL`);
process.exit(gagal ? 1 : 0);
