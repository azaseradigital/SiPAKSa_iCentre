/**
 * Cek: form Edit Santri tidak di-reset saat prop `student` berganti referensi
 * (re-render induk) dengan santri yang sama, tetapi tetap dimuat ulang saat
 * dialog dibuka kembali atau beralih ke santri lain.
 * Jalankan: npm run check:edit-santri-sync
 */
import { getEditStudentSyncKey, shouldSyncEditStudentForm } from './editStudentFormSync.ts';

let failures = 0;
const cek = (label: string, actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    console.error(`FAIL  ${label}\n      harapan: ${e}\n      hasil   : ${a}`);
  } else {
    console.log(`ok    ${label}`);
  }
};

const santriA = { id: 'std_1', id_santri: '21.01.001', nama: 'Ahmad' };
const santriASalinan = { ...santriA };
const santriB = { id: 'std_2', id_santri: '21.01.002', nama: 'Budi' };

cek('kunci identitas memakai id', getEditStudentSyncKey(santriA), 'std_1');
cek('kunci tetap sama untuk objek salinan', getEditStudentSyncKey(santriASalinan), getEditStudentSyncKey(santriA));
cek('kunci jatuh ke id_santri bila id kosong', getEditStudentSyncKey({ id_santri: '21.01.001' }), '21.01.001');
cek('kunci jatuh ke nama bila id dan id_santri kosong', getEditStudentSyncKey({ nama: 'Ahmad' }), 'Ahmad');
cek('kunci kosong untuk null', getEditStudentSyncKey(null), '');

cek('sinkron saat dialog pertama dibuka', shouldSyncEditStudentForm({
  isOpen: true,
  lastSyncedKey: null,
  studentKey: getEditStudentSyncKey(santriA),
}), true);

cek('tidak sinkron saat re-render dengan santri sama', shouldSyncEditStudentForm({
  isOpen: true,
  lastSyncedKey: getEditStudentSyncKey(santriA),
  studentKey: getEditStudentSyncKey(santriASalinan),
}), false);

cek('sinkron saat beralih ke santri lain', shouldSyncEditStudentForm({
  isOpen: true,
  lastSyncedKey: getEditStudentSyncKey(santriA),
  studentKey: getEditStudentSyncKey(santriB),
}), true);

cek('sinkron ulang setelah dialog ditutup lalu dibuka', (() => {
  // Simulasi: dialog ditutup -> kunci terakhir dikosongkan -> dibuka lagi
  const lastSyncedKey = null;
  return shouldSyncEditStudentForm({
    isOpen: true,
    lastSyncedKey,
    studentKey: getEditStudentSyncKey(santriA),
  });
})(), true);

cek('tidak sinkron saat dialog tertutup', shouldSyncEditStudentForm({
  isOpen: false,
  lastSyncedKey: null,
  studentKey: getEditStudentSyncKey(santriA),
}), false);

cek('tidak sinkron saat student null', shouldSyncEditStudentForm({
  isOpen: true,
  lastSyncedKey: null,
  studentKey: getEditStudentSyncKey(null),
}), false);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek sinkronisasi form Edit Santri lulus');
