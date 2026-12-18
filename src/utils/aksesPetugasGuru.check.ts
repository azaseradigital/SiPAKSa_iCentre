/**
 * Cek: pencocokan guru untuk whitelist petugas absensi.
 * Jalankan: npm run check:akses-petugas
 */
import { cocokGuruAkses, identifierGuruAkses, labelSwitchAksesGuru } from './aksesPetugasGuru.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const berEmail = { name: 'Ustadz Fulan', email: 'Fulan@Contoh.com', authUid: 'uid-fulan' };
const tanpaEmail = { name: 'Ustadzah Aminah', email: '', authUid: 'uid-aminah' };
const tanpaAkun = { name: 'Ustadz Tanpa Akun', email: '', authUid: '' };

// ── Identitas yang disimpan ─────────────────────────────────────────────────
cek('email dinormalisasi huruf kecil', identifierGuruAkses(berEmail) === 'fulan@contoh.com');
cek('fallback ke uid bila email kosong', identifierGuruAkses(tanpaEmail) === 'uid-aminah');
cek('fallback ke nama bila email & uid kosong', identifierGuruAkses(tanpaAkun) === 'Ustadz Tanpa Akun');
cek('identitas kosong aman', identifierGuruAkses(null) === '');

// ── Pencocokan entri whitelist ──────────────────────────────────────────────
cek('cocok lewat email (beda kapital)', cocokGuruAkses(' FULAN@contoh.com ', berEmail));
cek('cocok lewat uid', cocokGuruAkses('uid-aminah', tanpaEmail));
cek('cocok lewat nama (data lama)', cocokGuruAkses('ustadz tanpa akun', tanpaAkun));
cek('tidak cocok dengan guru lain', !cocokGuruAkses('fulan@contoh.com', tanpaEmail));
cek('entri kosong tidak cocok', !cocokGuruAkses('   ', berEmail));
cek('staf kosong tidak cocok', !cocokGuruAkses('fulan@contoh.com', null));

// ── Label switch Per Guru ───────────────────────────────────────────────────
cek('label: whitelist menang', labelSwitchAksesGuru(true, true) === 'Khusus');
cek('label: akses dari role', labelSwitchAksesGuru(false, true) === 'Otomatis');
cek('label: tanpa akses', labelSwitchAksesGuru(false, false) === 'Tertutup');
cek('label: deny menang = Dicabut', labelSwitchAksesGuru(true, true, true) === 'Dicabut');

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exitCode = 1;
} else {
  console.log('\nSemua cek akses petugas lolos');
}
