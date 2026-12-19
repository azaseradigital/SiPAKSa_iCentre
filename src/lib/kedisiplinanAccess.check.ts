/**
 * Cek: helper akses menu Kedisiplinan (cermin resolveCaller Worker).
 * Jalankan: npm run check:kedisiplinan-akses
 */
import {
  getKedisiplinanAccess,
  bolehKelolaCatatanKedisiplinan,
  normalizePeranKedisiplinan,
} from './kedisiplinanAccess.ts';

let gagal = 0;
const cek = (label: string, aktual: unknown, harapan: unknown) => {
  const a = JSON.stringify(aktual);
  const e = JSON.stringify(harapan);
  if (a !== e) {
    gagal++;
    console.error(`FAIL  ${label}\n      harapan: ${e}\n      hasil   : ${a}`);
  } else {
    console.log(`ok    ${label}`);
  }
};

// ── Normalisasi peran ───────────────────────────────────────────────────────
cek('spasi jadi underscore', normalizePeranKedisiplinan('Kepala Sekolah'), 'kepala_sekolah');
cek('musyrifah disamakan', normalizePeranKedisiplinan('Musyrifah'), 'musyrif');
cek('null aman', normalizePeranKedisiplinan(null), '');

// ── Guru (staf, bukan manajer) ──────────────────────────────────────────────
const guru = getKedisiplinanAccess({ role: 'guru', position: 'Guru' });
cek('guru: boleh baca', guru.allowed, true);
cek('guru: boleh tulis', guru.canWrite, true);
cek('guru: bukan baca-saja', guru.readOnly, false);
cek('guru: bukan manajer', guru.isManager, false);
cek('guru: bukan admin', guru.isAdmin, false);

// ── Musyrifah = musyrif → manajer prioritas ─────────────────────────────────
const musyrifah = getKedisiplinanAccess({ role: 'musyrifah' });
cek('musyrifah: dikenali sebagai staf', musyrifah.canWrite, true);
cek('musyrifah: manajer prioritas', musyrifah.isManager, true);
cek('musyrifah: bukan evaluator', musyrifah.isEvaluator, false);

// ── Kepala sekolah: manajer & evaluator ─────────────────────────────────────
const kepsek = getKedisiplinanAccess({ role: '', position: 'Kepala Sekolah' });
cek('kepsek via jabatan: staf', kepsek.canWrite, true);
cek('kepsek: manajer', kepsek.isManager, true);
cek('kepsek: evaluator', kepsek.isEvaluator, true);

// ── Admin & super admin ─────────────────────────────────────────────────────
const admin = getKedisiplinanAccess({ role: 'admin' });
cek('admin: admin', admin.isAdmin, true);
cek('admin: manajer & evaluator', [admin.isManager, admin.isEvaluator], [true, true]);

const superAdmin = getKedisiplinanAccess({ role: 'super_admin' });
cek('super admin: admin', superAdmin.isAdmin, true);

// ── Pimpinan lain ───────────────────────────────────────────────────────────
const kurikulum = getKedisiplinanAccess({ role: 'kurikulum' });
cek('kurikulum: evaluator', kurikulum.isEvaluator, true);
const kesiswaan = getKedisiplinanAccess({ position: 'Kesiswaan' });
cek('kesiswaan via jabatan: manajer', kesiswaan.isManager, true);
const adminAsrama = getKedisiplinanAccess({ role: 'admin_asrama' });
cek('admin asrama: manajer tetapi bukan evaluator', [adminAsrama.isManager, adminAsrama.isEvaluator], [true, false]);
const tu = getKedisiplinanAccess({ role: 'tu' });
cek('TU: staf tetapi bukan manajer/evaluator', [tu.canWrite, tu.isManager, tu.isEvaluator], [true, false, false]);

// ── Pengurus yayasan: baca-saja ─────────────────────────────────────────────
const yayasan = getKedisiplinanAccess({ role: 'pengurus_yayasan' });
cek('yayasan: boleh baca', yayasan.allowed, true);
cek('yayasan: tidak boleh tulis', yayasan.canWrite, false);
cek('yayasan: readOnly', yayasan.readOnly, true);
cek('yayasan: bukan manajer', yayasan.isManager, false);

// ── Ortu / wali: ditolak ────────────────────────────────────────────────────
const ortu = getKedisiplinanAccess({ role: 'ortu' });
cek('ortu: ditolak', [ortu.allowed, ortu.canWrite, ortu.readOnly], [false, false, false]);
const kosong = getKedisiplinanAccess({});
cek('tanpa peran: ditolak', kosong.allowed, false);

// ── Multi peran: role tambahan dihitung ─────────────────────────────────────
const multi = getKedisiplinanAccess({ role: 'guru', roles: ['guru', 'kurikulum'] });
cek('multi role: evaluator ikut dihitung', multi.isEvaluator, true);

// ── Token role dari klaim ikut dihitung ─────────────────────────────────────
const token = getKedisiplinanAccess({ role: 'guru' }, 'admin');
cek('token role admin: dikenali admin', token.isAdmin, true);

// ── Pengelolaan baris catatan ───────────────────────────────────────────────
const aksesAdmin = getKedisiplinanAccess({ role: 'admin' });
const aksesGuru = getKedisiplinanAccess({ role: 'guru' });
cek('admin boleh kelola catatan guru lain', bolehKelolaCatatanKedisiplinan('uid-admin', 'uid-guru', aksesAdmin), true);
cek('guru boleh kelola catatannya sendiri', bolehKelolaCatatanKedisiplinan('uid-guru', 'uid-guru', aksesGuru), true);
cek('guru tidak boleh kelola catatan orang lain', bolehKelolaCatatanKedisiplinan('uid-guru', 'uid-lain', aksesGuru), false);
cek('pencatat kosong ditolak untuk non-admin', bolehKelolaCatatanKedisiplinan('uid-guru', null, aksesGuru), false);
cek('uid pemanggil kosong ditolak', bolehKelolaCatatanKedisiplinan(null, null, aksesGuru), false);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exitCode = 1;
} else {
  console.log('\nSemua cek akses kedisiplinan lolos');
}
