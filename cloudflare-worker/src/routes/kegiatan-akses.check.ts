/**
 * Cek: matriks hak akses modul Panitia Kegiatan.
 * Jalankan: npm run check:kegiatan-akses
 */
import { hitungAksesKegiatan, bolehJadiPetugasAbsensi, daftarMencakupUser } from './kegiatan-akses.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const admin = hitungAksesKegiatan({ privileged: true, whitelisted: false, member: false });
const anggota = hitungAksesKegiatan({ privileged: false, whitelisted: false, member: true });
const petugas = hitungAksesKegiatan({ privileged: false, whitelisted: true, member: false });
const stafBiasa = hitungAksesKegiatan({ privileged: false, whitelisted: false, member: false });
const petugasSekaligusAnggota = hitungAksesKegiatan({ privileged: false, whitelisted: true, member: true });

// ── Admin / Kepala Sekolah ──────────────────────────────────────────────────
cek('admin boleh kelola acara', admin.canCreate && admin.canEdit);
cek('admin boleh absensi', admin.canAbsen);
cek('admin melihat keuangan', admin.finance);

// ── Anggota panitia tertaut ─────────────────────────────────────────────────
cek('anggota boleh edit, tidak boleh buat acara', anggota.canEdit && !anggota.canCreate);
cek('anggota boleh absensi', anggota.canAbsen);
cek('anggota tidak melihat keuangan', !anggota.finance);

// ── Petugas absensi terpilih (whitelist) ────────────────────────────────────
cek('petugas boleh absensi', petugas.canAbsen);
cek('petugas TIDAK boleh edit acara', !petugas.canEdit);
cek('petugas TIDAK boleh buat acara', !petugas.canCreate);
cek('petugas TIDAK melihat keuangan', !petugas.finance);

// ── Staf biasa ──────────────────────────────────────────────────────────────
cek('staf biasa tidak boleh absensi', !stafBiasa.canAbsen);
cek('staf biasa tidak boleh edit/buat', !stafBiasa.canEdit && !stafBiasa.canCreate);

// ── Petugas yang juga anggota ───────────────────────────────────────────────
cek('petugas + anggota tetap boleh edit', petugasSekaligusAnggota.canEdit);
cek('petugas + anggota boleh absensi', petugasSekaligusAnggota.canAbsen);

// ── Deny list petugas absensi (menu_permissions.denied_users) ───────────────
const guru = { email: 'Guru@Contoh.com', uid: 'uid-guru' };
const allowed = JSON.stringify(['guru@contoh.com']);
const denied = JSON.stringify(['UID-GURU']);

cek('email cocok daftar (beda kapital)', daftarMencakupUser(allowed, guru));
cek('uid cocok daftar', daftarMencakupUser(denied, guru));
cek('identitas lain tidak cocok', !daftarMencakupUser(JSON.stringify(['lain@contoh.com']), guru));
cek('daftar null / JSON rusak aman', !daftarMencakupUser(null, guru) && !daftarMencakupUser('{rusak', guru));
cek('petugas lolos bila tidak dicabut', bolehJadiPetugasAbsensi(allowed, '[]', guru));
cek('petugas DICABUT lewat deny list', !bolehJadiPetugasAbsensi(allowed, denied, guru));
cek('guru tidak terdaftar tetap bukan petugas', !bolehJadiPetugasAbsensi('[]', '[]', guru));

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exitCode = 1;
} else {
  console.log('\nSemua cek hak akses kegiatan lolos');
}
