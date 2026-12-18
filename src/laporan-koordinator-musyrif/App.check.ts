/**
 * Cek: halaman Laporan Musyrif tidak lagi membuka jalur registrasi mandiri
 * (kode akses hardcoded) yang bisa menulis authorized_staff/users dari klien.
 * Jalankan: npm run check:musyrif-akses
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const here = dirname(fileURLToPath(import.meta.url));
const sumber = readFileSync(join(here, 'App.tsx'), 'utf8');

cek('tidak ada kode akses hardcoded', !sumber.includes('VALID_CODES'));
cek('tidak ada penulisan authorized_staff dari klien', !sumber.includes('staffApi.create'));
cek('tidak ada penulisan profil users dari klien', !sumber.includes('upsertUserProfile'));
cek('tidak ada form registrasi mandiri', !sumber.includes('handleRegisterSubmit') && !sumber.includes('Daftar Akun Asatidzah'));
cek('tidak ada form kode akses', !sumber.includes('regPasscode'));

cek('guard akses terbatas tersedia', sumber.includes('if (!isStaffAuthorized)'));
cek('pesan akses terbatas tampil untuk akun non-staf', sumber.includes('Akses Terbatas'));
cek('tombol kembali ke beranda tersedia', sumber.includes("navigate('/home')"));

// Item 4: tanpa jalur login Google / cek staf Firestore lama
cek('tidak ada GoogleAuthService di halaman', !sumber.includes('GoogleAuthService'));
cek('tidak ada checkIsStaffEmail', !sumber.includes('checkIsStaffEmail'));
cek('tidak ada handleGoogleLogin', !sumber.includes('handleGoogleLogin'));
cek('tidak ada state isSigningIn/authError lama', !sumber.includes('isSigningIn') && !sumber.includes('authError'));
cek('guard belum login arahkan ke /login SiPAKSa', sumber.includes("navigate('/login?redirect=%2Flaporan-musyrif')"));

// Item 4: tidak ada kunci tanggal UTC untuk tanggal/periode laporan
cek('tidak ada periode dari toISOString', !sumber.includes("toISOString().slice(0, 7)"));
cek('tidak ada tanggal dari toISOString.split', !sumber.includes("toISOString().split('T')[0]"));

// Item 4: presensi tidak dipalsukan
cek('tidak ada default status Hadir untuk semua staf', !sumber.includes("status: 'Hadir'"));
cek('tidak ada teks default seluruh musyrif hadir', !sumber.includes('kehadiranMusyrifTeks: \'Alhamdulillah seluruh musyrif hadir'));
cek('status awal presensi Belum Diisi', sumber.includes("status: 'Belum Diisi'"));

// Item 4: status pelanggaran Baru sesuai tipe
cek('tidak ada cast as any untuk status Baru', !sumber.includes("'Baru' as any"));
cek('opsi Menunggu Sidang tersedia di pilihan status', sumber.includes('<option value="Menunggu Sidang">'));

// Perhatian khusus: daftar santri terstruktur & hitungan jujur
cek('hitungan perhatian khusus dari baris terstruktur', sumber.includes('hitungSantriPerhatianKhusus(currentLaporan.santriPerhatianKhususItems)'));
cek('tidak ada hitungan 0/1 dari teks bebas', !sumber.includes('santriPerhatianKhususTeks ? 1 : 0'));
cek('bagian 3 punya tambah & hapus santri', sumber.includes('handleAddPerhatian') && sumber.includes('handleRemovePerhatian'));
cek('formatter memuat santri perhatian khusus terstruktur', readFileSync(join(here, 'utils', 'formatter.ts'), 'utf8').includes('santriPerhatianKhususItems'));

const tipeSumber = readFileSync(join(here, 'types.ts'), 'utf8');
cek('tipe StatusPelanggaran memuat Baru', tipeSumber.includes("'Baru'"));
cek('tipe AttendanceStatus memuat Belum Diisi', tipeSumber.includes("'Belum Diisi'"));

// Item 5: rapikan UI & buang kode mati
cek('tidak ada emoji kaca pembesar di tombol pedoman', !sumber.includes('🔍'));
cek('tombol Simpan punya label teks', sumber.includes("'Simpan'") && sumber.includes("'Menyimpan...'"));
cek('hapus arsip minta konfirmasi', sumber.includes("title: 'Hapus laporan?'") && sumber.includes("confirmLabel: 'Hapus'"));
cek('kota kop cetak Pangkalpinang', sumber.includes('Ponpes Islamic Centre At-Tauhid Pangkalpinang') && !sumber.includes('At-Tauhid Surabaya'));

cek('folder components mati sudah dihapus', !existsSync(join(here, 'components')));
const serviceSumber = readFileSync(join(here, '..', 'services', 'laporanMusyrifService.ts'), 'utf8');
cek('service tanpa method mati subscribe/save/fetchCentralViolations', !serviceSumber.includes('subscribe:') && !serviceSumber.includes('save:') && !serviceSumber.includes('fetchCentralViolations'));
cek('service tanpa formatForWhatsApp/exportPdf/jsPDF', !serviceSumber.includes('formatForWhatsApp') && !serviceSumber.includes('exportPdf') && !serviceSumber.includes('jsPDF'));
cek('service tanpa syncViolationToCentralDB/delete lama', !serviceSumber.includes('syncViolationToCentralDB') && !serviceSumber.includes('delete: async'));
cek('initialData hanya menyisakan DAFTAR_ASRAMA', !readFileSync(join(here, 'data', 'initialData.ts'), 'utf8').includes('TEMPLATE_PELANGGARAN'));

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lulus');
