// Jalankan: npx tsx _surattest/spmb-access-gate.check.ts
import { getSpmbAccess } from '../src/lib/spmbAccess';

const kasus: Array<[string, any, boolean]> = [
  ['TU', { role: 'tu', position: 'TU' }, false],
  ['Super Admin', { role: 'super_admin', position: 'Super Admin' }, true],
  ['Kepala Sekolah', { role: 'kepala_sekolah', position: 'Kepala Sekolah' }, true],
  ['Pengurus Yayasan', { role: 'pengurus_yayasan', position: 'Pengurus Yayasan' }, false],
  ['petugas_monitor (regresi "tu")', { role: 'petugas_monitor', position: 'Petugas Monitor' }, false],
  ['TU + role tambahan Super Admin', { role: 'tu', position: 'TU', roles: ['super_admin'] }, true],
  ['Penguji', { role: 'guru_tahfidz', position: 'Penguji Tahsin' }, false],
];

let gagal = 0;
for (const [nama, ctx, harap] of kasus) {
  const a = getSpmbAccess(ctx);
  const got = a.isSuperAdminOrKepsek;
  if (got !== harap) gagal++;
  console.log(`${got === harap ? 'OK ' : 'SALAH'} ${nama}: menu=${got} mode=${a.mode} canManage=${a.canManage} (harapan ${harap})`);
}
console.log(gagal === 0 ? '\nsemua kasus lolos' : `\n${gagal} kasus gagal`);
process.exit(gagal ? 1 : 0);
