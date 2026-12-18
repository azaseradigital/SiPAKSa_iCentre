/**
 * Cek: penentu role efektif saat login (akun ganda Guru + Wali Santri).
 * Jalankan: npm run check:auth-role
 */
import { resolveEffectiveRole, profileHasStaffEvidence, isStaffRoleValue } from '@/lib/authRole';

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

// 1. Kasus bug: akun gmail guru, kolom users.role pernah ditimpa jadi 'ortu',
//    tapi authorized_staff masih mencatat "Wali Kelas". Tanpa anak tertaut /
//    domain @ortu, residu 'ortu' itu sampah dan harus dibuang dari daftar role.
const guruKenaDrift = resolveEffectiveRole({
  email: 'guru.teladan@gmail.com',
  role: 'ortu',
  roles: ['ortu'],
  position: 'Wali Santri',
  positions: ['Wali Santri'],
  santriId: '',
  santriIds: [],
  directory: { role: 'wali_kelas', position: 'Wali Kelas' },
});
cek('guru dengan role drifted -> role utama staf', guruKenaDrift.role, 'wali_kelas');
cek('guru dengan role drifted -> residu ortu dibuang', guruKenaDrift.roles.includes('ortu'), false);
cek('guru dengan role drifted -> isStaff', guruKenaDrift.isStaff, true);
cek('guru dengan role drifted -> jabatan utama staf', guruKenaDrift.position, 'Wali Kelas');

// 2. Guru yang memang menautkan anaknya sendiri (santriIds terisi).
const guruPunyaAnak = resolveEffectiveRole({
  email: 'budi@smpita.id',
  role: 'guru',
  roles: ['guru', 'ortu'],
  position: 'Guru',
  positions: ['Guru', 'Wali Santri'],
  santriIds: ['0001.01.0001'],
});
cek('guru + santri tertaut -> dashboard staf', guruPunyaAnak.role, 'guru');
cek('guru + santri tertaut -> akses wali tetap ada', guruPunyaAnak.roles.includes('ortu'), true);
cek('guru + santri tertaut -> dikenali sebagai wali juga', guruPunyaAnak.isWali, true);

// 3. Wali murni (akun {id_santri}@ortu.icentre.id) tidak boleh berubah.
const waliMurni = resolveEffectiveRole({
  email: '0001.01.0001@ortu.icentre.id',
  role: 'ortu',
  roles: ['ortu'],
  position: 'Wali Santri',
  positions: ['Wali Santri'],
  santriIds: ['0001.01.0001'],
});
cek('wali murni -> ortu', waliMurni.role, 'ortu');
cek('wali murni -> tanpa role staf', waliMurni.isStaff, false);
cek('wali murni -> jabatan tetap', waliMurni.position, 'Wali Santri');

// 4. Wali murni yang belum punya baris profil sama sekali.
const waliBaru = resolveEffectiveRole({ email: '081234567890@ortu.icentre.id', role: 'ortu', position: 'Wali Santri' });
cek('wali baru tanpa profil -> ortu', waliBaru.role, 'ortu');
cek('wali baru tanpa profil -> roles [ortu]', waliBaru.roles, ['ortu']);

// 5. Akun @ortu yang sudah di-upgrade jadi staf (perilaku lama dipertahankan).
const waliDiUpgrade = resolveEffectiveRole({
  email: '0001.01.0001@ortu.icentre.id',
  role: 'tu',
  roles: ['tu'],
  position: 'TU',
  santriIds: ['0001.01.0001'],
});
cek('wali di-upgrade staf -> role staf', waliDiUpgrade.role, 'tu');
cek('wali di-upgrade staf -> ortu tidak dihapus', waliDiUpgrade.roles.includes('ortu'), true);

// 6. Role kosong tapi jabatan sudah jelas.
const jabatanOnly = resolveEffectiveRole({ email: 'siti@icentre.id', role: 'user', position: 'Guru Tahfizh' });
cek('hanya jabatan -> guru_tahfidz', jabatanOnly.role, 'guru_tahfidz');

// 7. Alias lama dinormalkan.
cek('alias wali_santri -> ortu', resolveEffectiveRole({ role: 'wali_santri' }).role, 'ortu');
cek('alias teacher -> guru', resolveEffectiveRole({ role: 'teacher', email: 'a@b.id' }).role, 'guru');

// 8. Tidak ada bukti peran apa pun -> user biasa, bukan ortu.
const tanpaBukti = resolveEffectiveRole({ email: 'wargabiasa@gmail.com', role: 'user', position: 'Pengguna' });
cek('tanpa bukti -> user', tanpaBukti.role, 'user');
cek('tanpa bukti -> bukan wali', tanpaBukti.isWali, false);

// 9. Beberapa role staf: role utama = yang paling tinggi hierarkinya.
const multiStaf = resolveEffectiveRole({ email: 'a@b.id', roles: ['penguji', 'kepala_sekolah'] });
cek('multi staf -> role utama tertinggi', multiStaf.role, 'kepala_sekolah');
cek('multi staf -> role lain tetap tersimpan', multiStaf.roles.includes('penguji'), true);

// 9b. Role utama pilihan admin harus bertahan, role tambahan tidak boleh hilang
//     saat akun login (kasus Kepala Sekolah + Admin). `admin` lebih tinggi di
//     hierarki, jadi tanpa aturan eksplisit role utama akan ter-flip ke admin.
const multiDenganUtama = resolveEffectiveRole({
  email: 'subrian@icentre.id',
  role: 'kepala_sekolah',
  roles: ['kepala_sekolah', 'admin'],
  position: 'Kepala Sekolah',
  positions: ['Kepala Sekolah'],
  directory: { role: 'kepala_sekolah', position: 'Kepala Sekolah' },
});
cek('role utama eksplisit -> tetap kepala_sekolah', multiDenganUtama.role, 'kepala_sekolah');
cek('role utama eksplisit -> admin tetap ada', multiDenganUtama.roles.includes('admin'), true);

// 9c. Direktori hanya menyebut jabatan lebih tinggi tanpa role (mis. baris
//     authorized_staff lama) -> role utama tetap naik, bukan turun ke profil.
const direktoriJabatanSaja = resolveEffectiveRole({
  email: 'naik@gmail.com',
  role: 'guru',
  roles: ['guru'],
  position: 'Guru',
  positions: ['Guru'],
  directory: { role: null, position: 'Kepala Sekolah' },
});
cek('direktori jabatan saja -> role utama ikut naik', direktoriJabatanSaja.role, 'kepala_sekolah');

// 10. Penanda untuk memutuskan perlu tidaknya menanyakan direktori staf.
cek('profil wali -> perlu tanya direktori? tidak ada bukti staf',
  profileHasStaffEvidence({ role: 'ortu', position: 'Wali Santri' }), false);
cek('profil guru -> bukti staf ada',
  profileHasStaffEvidence({ role: 'guru', position: 'Guru' }), true);
cek('isStaffRoleValue(ortu) -> false', isStaffRoleValue('ortu'), false);
cek('isStaffRoleValue(guru_tahfidz) -> true', isStaffRoleValue('guru_tahfidz'), true);

// 11. Role staf sudah benar tapi kolom jabatan masih 'Wali Santri' (sisa
//     penimpaan lama) — jabatan utama harus ikut diselaraskan.
const jabatanTertinggal = resolveEffectiveRole({
  email: 'sari@icentre.id',
  role: 'guru',
  roles: ['guru'],
  position: 'Wali Santri',
  positions: ['Wali Santri'],
  santriIds: ['0001.01.0002'],
});
cek('guru + jabatan sisa wali -> jabatan jadi Guru', jabatanTertinggal.position, 'Guru');
cek('guru + jabatan sisa wali -> ortu tetap ada', jabatanTertinggal.roles.includes('ortu'), true);

// 12. Wali yang menautkan anak lewat Google + validasi ID Santri: profil D1
//     ditulis role ortu (bukan domain @ortu, email Gmail). Setelah context
//     disegarkan, peran efektif harus wali murni — bukan 'user' yang membuat
//     guard /ortu-dashboard melempar ke /home dan menu staf muncul.
const waliGoogleTertaut = resolveEffectiveRole({
  email: 'wali.khoiri@gmail.com',
  role: 'ortu',
  roles: ['ortu'],
  position: 'Wali Santri',
  positions: ['Wali Santri'],
  santriId: '2425.04.0123',
  santriIds: ['2425.04.0123'],
  directory: null,
});
cek('wali Google tertaut -> role ortu', waliGoogleTertaut.role, 'ortu');
cek('wali Google tertaut -> isWali', waliGoogleTertaut.isWali, true);
cek('wali Google tertaut -> bukan staf', waliGoogleTertaut.isStaff, false);
cek('wali Google tertaut -> memakai layout wali', !profileHasStaffEvidence({
  role: waliGoogleTertaut.role,
  roles: waliGoogleTertaut.roles,
  position: waliGoogleTertaut.position,
  positions: waliGoogleTertaut.positions,
}), true);

// 13. State awal AuthContext untuk akun Gmail yang belum tertaut (role sisa
//     'user') memang bukan wali — dasar kenapa context wajib disegarkan
//     sesudah penautan, bukan dinavigasi dengan state lama.
const belumTertaut = resolveEffectiveRole({
  email: 'wali.khoiri@gmail.com',
  role: 'user',
  roles: ['user'],
  position: 'Pengguna',
  positions: ['Pengguna'],
  santriId: null,
  santriIds: [],
});
cek('Gmail belum tertaut -> role user', belumTertaut.role, 'user');
cek('Gmail belum tertaut -> bukan wali', belumTertaut.isWali, false);

if (failures > 0) {
  console.error(`\n${failures} pemeriksaan GAGAL`);
  process.exit(1);
}
console.log('\nSemua pemeriksaan role efektif LULUS');
