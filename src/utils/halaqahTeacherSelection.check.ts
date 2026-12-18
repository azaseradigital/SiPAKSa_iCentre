import { resolveAutoSelectedTeacher } from './halaqahTeacherSelection.ts';

let failed = 0;
function cek(nama: string, kondisi: boolean) {
  if (kondisi) console.log(`ok - ${nama}`);
  else {
    failed++;
    console.error(`FAIL - ${nama}`);
  }
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const list = ['Ahmad', 'Budi', 'Citra'];

cek('pilihan kosong + displayName cocok → nama dari daftar', resolveAutoSelectedTeacher({
  selectedTeacherName: '', lastAutoSelectedTeacher: '', displayName: 'ahmad', teacherList: list, isSameTeacher: same,
}) === 'Ahmad');

cek('pilihan kosong + displayName tidak cocok → tetap displayName', resolveAutoSelectedTeacher({
  selectedTeacherName: '', lastAutoSelectedTeacher: '', displayName: 'Dewi', teacherList: list, isSameTeacher: same,
}) === 'Dewi');

cek('pilihan kosong + tanpa displayName → guru pertama', resolveAutoSelectedTeacher({
  selectedTeacherName: '', lastAutoSelectedTeacher: '', displayName: '', teacherList: list, isSameTeacher: same,
}) === 'Ahmad');

cek('daftar guru masih kosong → tidak memilih apa-apa', resolveAutoSelectedTeacher({
  selectedTeacherName: '', lastAutoSelectedTeacher: '', displayName: 'Ahmad', teacherList: [], isSameTeacher: same,
}) === null);

cek('pilihan otomatis sebelumnya boleh diganti saat displayName berubah', resolveAutoSelectedTeacher({
  selectedTeacherName: 'Ahmad', lastAutoSelectedTeacher: 'Ahmad', displayName: 'Budi', teacherList: list, isSameTeacher: same,
}) === 'Budi');

cek('pilihan manual dipertahankan saat daftar guru berubah', resolveAutoSelectedTeacher({
  selectedTeacherName: 'Citra', lastAutoSelectedTeacher: 'Ahmad', displayName: 'Ahmad', teacherList: list, isSameTeacher: same,
}) === null);

cek('pilihan manual tetap dipertahankan tanpa displayName', resolveAutoSelectedTeacher({
  selectedTeacherName: 'Citra', lastAutoSelectedTeacher: 'Ahmad', displayName: '', teacherList: list, isSameTeacher: same,
}) === null);

if (failed > 0) {
  console.error(`${failed} pemeriksaan gagal`);
  process.exit(1);
}
console.log('semua pemeriksaan lolos');
