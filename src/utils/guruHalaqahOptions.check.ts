/**
 * Cek: opsi filter Guru Halaqah (termasuk staf rangkap Wali Kelas + halaqah).
 * Jalankan: npm run check:guru-halaqah
 */
import {
  isKandidatGuruHalaqah,
  punyaPenugasanHalaqah,
  susunOpsiGuruHalaqah,
} from './guruHalaqahOptions.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

// ── Deteksi penugasan halaqah ────────────────────────────────────────────────
cek('assignedHalaqahId berisi → punya halaqah', punyaPenugasanHalaqah({ assignedHalaqahId: 'MT HQ 001' }));
cek('assignedHalaqahIds array berisi → punya halaqah', punyaPenugasanHalaqah({ assignedHalaqahIds: ['MT HQ 002'] }));
cek('assignedHalaqahIds array kosong → tidak', !punyaPenugasanHalaqah({ assignedHalaqahIds: [] }));
cek('tanpa penugasan → tidak', !punyaPenugasanHalaqah({ name: 'X', position: 'Wali Kelas' }));

// ── Kandidat guru halaqah ────────────────────────────────────────────────────
cek('jabatan Guru Tahfizh → kandidat', isKandidatGuruHalaqah({ position: 'Guru Tahfizh' }));
cek('jabatan Musyrif → kandidat', isKandidatGuruHalaqah({ position: 'Musyrif' }));
cek('role guru_tahfidz (position Wali Kelas) → kandidat', isKandidatGuruHalaqah({ position: 'Wali Kelas', role: 'guru_tahfidz' }));
cek('Wali Kelas + assignedHalaqahId → kandidat', isKandidatGuruHalaqah({
  name: 'Muhammad Naufal Hudiya',
  position: 'Wali Kelas',
  role: 'wali_kelas',
  assignedHalaqahId: 'MT HQ 001',
}));
cek('Wali Kelas tanpa halaqah → bukan kandidat', !isKandidatGuruHalaqah({
  name: 'Wali Biasa',
  position: 'Wali Kelas',
  role: 'wali_kelas',
}));
cek('TU bukan kandidat', !isKandidatGuruHalaqah({ name: 'Staf TU', position: 'TU', role: 'tu' }));

// ── Susunan opsi ─────────────────────────────────────────────────────────────
const opsi = susunOpsiGuruHalaqah([
  { name: 'Ahmad Ibnu Abbas', position: 'Musyrif' },
  { name: 'Muhammad Naufal Hudiya', position: 'Wali Kelas', role: 'wali_kelas', assignedHalaqahId: 'MT HQ 001' },
  { name: 'Harziki, A.Md.T.', position: 'Wali Kelas', role: 'wali_kelas', assignedHalaqahIds: ['MT HQ 002'] },
  { name: 'Desi Sandra, S.Pd.', position: 'Guru Tahfizh' },
  { name: 'Staf TU', position: 'TU', role: 'tu' },
  { name: 'Wali Biasa', position: 'Wali Kelas', role: 'wali_kelas' },
  { name: '  ', position: 'Guru Tahfizh' },
  null,
]);
cek('Naufal (Wali Kelas + halaqah) masuk opsi', opsi.includes('Muhammad Naufal Hudiya'));
cek('Harziki (Wali Kelas + halaqah) masuk opsi', opsi.includes('Harziki, A.Md.T.'));
cek('Guru Tahfizh biasa tetap masuk', opsi.includes('Desi Sandra, S.Pd.'));
cek('Musyrif tetap masuk', opsi.includes('Ahmad Ibnu Abbas'));
cek('TU dan Wali Kelas tanpa halaqah tidak masuk', !opsi.includes('Staf TU') && !opsi.includes('Wali Biasa'));
cek('nama kosong diabaikan', opsi.every(n => n.trim().length > 0));

// ── Dedup + pembersih awalan gelar ───────────────────────────────────────────
const opsiBersih = susunOpsiGuruHalaqah(
  [
    { name: 'Ustadz Naufal Hudiya', position: 'Wali Kelas', assignedHalaqahId: 'MT HQ 001' },
    { name: 'Naufal Hudiya', position: 'Guru Tahfizh' },
  ],
  (nama) => nama.replace(/^ustadz\s+/i, '').trim()
);
cek('nama sama setelah awalan dibuang di-dedup', JSON.stringify(opsiBersih) === JSON.stringify(['Naufal Hudiya']));
cek('daftar kosong → opsi kosong', susunOpsiGuruHalaqah([]).length === 0 && susunOpsiGuruHalaqah(null).length === 0);

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek opsi guru halaqah lulus.');
