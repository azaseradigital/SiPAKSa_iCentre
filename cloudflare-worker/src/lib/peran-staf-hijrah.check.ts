/**
 * Cek: penentuan role & position staf saat sinkronisasi Hijrah.
 * Jalankan: npm run check:peran-staf-hijrah
 */
import {
  peranDariJabatanHijrah,
  punyaPenugasanHalaqah,
  resolusiPeranStafHijrah,
} from './peran-staf-hijrah.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

// ── Mapping jabatan Hijrah → position/role ───────────────────────────────────
const tahfidz = peranDariJabatanHijrah('Guru Tahfidz');
cek('Guru Tahfidz → guru_tahfidz', tahfidz.position === 'Guru Tahfizh' && tahfidz.role === 'guru_tahfidz');
const tahfizh = peranDariJabatanHijrah('Guru Tahfizh');
cek('Guru Tahfizh → guru_tahfidz', tahfizh.position === 'Guru Tahfizh' && tahfizh.role === 'guru_tahfidz');
const wali = peranDariJabatanHijrah('Wali Kelas');
cek('Wali Kelas → wali_kelas', wali.position === 'Wali Kelas' && wali.role === 'wali_kelas');
const musyrif = peranDariJabatanHijrah('Musyrif');
cek('Musyrif → musyrif', musyrif.position === 'Musyrif' && musyrif.role === 'musyrif');
const mupel = peranDariJabatanHijrah('Guru Mupel SD');
cek('jabatan lain dipertahankan teksnya', mupel.position === 'Guru Mupel SD' && mupel.role === 'guru');
cek('jabatan kosong → Guru', peranDariJabatanHijrah('').position === 'Guru' && peranDariJabatanHijrah('').role === 'guru');
cek('jabatan "-" → Guru', peranDariJabatanHijrah('-').position === 'Guru');

// ── Deteksi penugasan halaqah ────────────────────────────────────────────────
cek('assigned_halaqah_id berisi → punya halaqah', punyaPenugasanHalaqah({ assigned_halaqah_id: 'MT HQ 001' }));
cek('assigned_halaqah_id kosong/spasi → tidak', !punyaPenugasanHalaqah({ assigned_halaqah_id: '   ' }));
cek('ids_json berisi daftar → punya halaqah', punyaPenugasanHalaqah({ assigned_halaqah_ids_json: '["MT HQ 001","MT HQ 002"]' }));
cek('ids_json array kosong → tidak', !punyaPenugasanHalaqah({ assigned_halaqah_ids_json: '[]' }));
cek('ids_json bukan JSON sah → tidak', !punyaPenugasanHalaqah({ assigned_halaqah_ids_json: '{rusak' }));
cek('baris null → tidak', !punyaPenugasanHalaqah(null));

// ── Resolver: kasus Naufal/Harziki (Wali Kelas + penugasan halaqah) ──────────
const naufalLama = {
  role: 'wali_kelas',
  position: 'Wali Kelas',
  assigned_halaqah_id: 'MT HQ 001',
  assigned_halaqah_ids_json: '["MT HQ 001"]',
};
const hasilNaufal = resolusiPeranStafHijrah(wali, naufalLama);
cek(
  'Wali Kelas + halaqah → position Wali Kelas, role guru_tahfidz',
  hasilNaufal.position === 'Wali Kelas' && hasilNaufal.role === 'guru_tahfidz'
);

// Sinkron kedua harus stabil (tidak berbalik jadi wali_kelas lalu hilang)
const barisSetelahSync = {
  role: hasilNaufal.role,
  position: hasilNaufal.position,
  assigned_halaqah_id: naufalLama.assigned_halaqah_id,
  assigned_halaqah_ids_json: naufalLama.assigned_halaqah_ids_json,
};
const hasilSyncKedua = resolusiPeranStafHijrah(wali, barisSetelahSync);
cek(
  'sync berulang tetap menghasilkan peran yang sama',
  hasilSyncKedua.position === 'Wali Kelas' && hasilSyncKedua.role === 'guru_tahfidz'
);

const harzikiLama = {
  role: 'wali_kelas',
  position: 'Wali Kelas',
  assigned_halaqah_ids_json: '["MT HQ 002"]',
};
cek(
  'halaqah dari ids_json saja juga melindungi role tahfidz',
  resolusiPeranStafHijrah(wali, harzikiLama).role === 'guru_tahfidz'
);

const waliTanpaHalaqah = resolusiPeranStafHijrah(wali, { role: 'wali_kelas', position: 'Wali Kelas' });
cek(
  'Wali Kelas tanpa halaqah tetap wali_kelas',
  waliTanpaHalaqah.position === 'Wali Kelas' && waliTanpaHalaqah.role === 'wali_kelas'
);

const guruBiasaHalaqah = resolusiPeranStafHijrah(peranDariJabatanHijrah('Guru Mupel SD'), {
  role: 'guru',
  position: 'Guru',
  assigned_halaqah_id: 'MT HQ 003',
});
cek(
  'guru mapel + halaqah → jabatan tetap, role guru_tahfidz',
  guruBiasaHalaqah.position === 'Guru Mupel SD' && guruBiasaHalaqah.role === 'guru_tahfidz'
);

const musyrifHalaqah = resolusiPeranStafHijrah(musyrif, {
  role: 'musyrif',
  position: 'Musyrif',
  assigned_halaqah_id: 'MT HQ 004',
});
cek(
  'Musyrif + halaqah tetap musyrif',
  musyrifHalaqah.position === 'Musyrif' && musyrifHalaqah.role === 'musyrif'
);

const tahfidzHalaqah = resolusiPeranStafHijrah(tahfidz, naufalLama);
cek(
  'Guru Tahfizh dari Hijrah tetap Guru Tahfizh',
  tahfidzHalaqah.position === 'Guru Tahfizh' && tahfidzHalaqah.role === 'guru_tahfidz'
);

// ── Role istimewa tidak boleh tertimpa ───────────────────────────────────────
const tuLama = { role: 'tu', position: 'TU' };
const hasilTu = resolusiPeranStafHijrah(tahfidz, tuLama);
cek(
  'role istimewa TU tetap TU meski jabatan Hijrah Guru Tahfizh',
  hasilTu.position === 'TU' && hasilTu.role === 'tu'
);
const kepalaLama = { role: 'kepala_sekolah', position: 'Kepala Sekolah' };
const hasilKepala = resolusiPeranStafHijrah(wali, kepalaLama);
cek(
  'role istimewa Kepala Sekolah tetap',
  hasilKepala.position === 'Kepala Sekolah' && hasilKepala.role === 'kepala_sekolah'
);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek peran staf Hijrah lulus.');
