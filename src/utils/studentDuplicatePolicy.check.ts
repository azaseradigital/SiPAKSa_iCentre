/**
 * Cek: keputusan blokir/konfirmasi saat menyimpan data santri yang mirip.
 * Kasus utama: santri aktif SDITA dan baris "Calon" SMPITA 2027 berbagi NIK.
 * Jalankan: npm run check:duplikat-policy
 */
import { checkDuplicate, type StudentRecord } from '../hooks/useDuplicateCheck.ts';
import { decideDuplicateSave } from './studentDuplicatePolicy.ts';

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

const CALON_SMP: StudentRecord = {
  id: 'std_calon_smp',
  nama: 'Almeer Ashif Abbad',
  nik: '1901042708130005',
  kelas: '7A',
  tingkat: 'SMPITA',
  status: 'Calon',
  angkatan: '2027',
};

const AKTIF_LAIN: StudentRecord = {
  id: 'std_aktif_lain',
  nama: 'Orang Lain',
  nik: '1111222233334444',
  kelas: '5A',
  tingkat: 'SDITA',
  status: 'Aktif',
};

const FIELD_NO_CHANGE = {
  identifiersChanged: { nik: false, nis: false, nisn: false },
  identityChanged: false,
};

// 1. Form santri SDITA: NIK sama dengan baris Calon → hanya peringatan.
const nikCalon = checkDuplicate(
  { nama: 'Almeer Ashif Abbad', nik: '1901042708130005' },
  [CALON_SMP],
  'id_sdita'
);
cek('bentrok Calon bukan critical', nikCalon.matches[0]?.severity, 'warning');

// 2. Bug asli: edit tanpa mengubah identitas tidak boleh diblokir.
const tanpaPerubahan = decideDuplicateSave(nikCalon, FIELD_NO_CHANGE);
cek('edit non-identitas tidak diblokir', tanpaPerubahan.blockingMatch, null);
cek('edit non-identitas tanpa konfirmasi', tanpaPerubahan.confirmMatch, null);

// 3. Mengubah nama ayah (identitas) → minta konfirmasi, tetap boleh simpan.
const ubahIdentitas = decideDuplicateSave(nikCalon, {
  identifiersChanged: { nik: false, nis: false, nisn: false },
  identityChanged: true,
});
cek('ubah identitas tetap tidak diblokir', ubahIdentitas.blockingMatch, null);
cek('ubah identitas minta konfirmasi', ubahIdentitas.confirmMatch?.matchedStudent.id, 'std_calon_smp');

// 4. NIK diubah menjadi NIK santri Aktif lain → blokir.
const nikAktif = checkDuplicate(
  { nama: 'Orang Baru', nik: '1111222233334444' },
  [AKTIF_LAIN]
);
cek('bentrok santri aktif critical', nikAktif.matches[0]?.severity, 'critical');
const gantiNik = decideDuplicateSave(nikAktif, {
  identifiersChanged: { nik: true, nis: false, nisn: false },
  identityChanged: true,
});
cek('NIK berubah ke santri aktif diblokir', gantiNik.blockingMatch?.matchedStudent.id, 'std_aktif_lain');

// 5. Bentrok lama dengan santri aktif, identitas tidak diubah → tidak diblokir.
const nikLama = decideDuplicateSave(nikAktif, FIELD_NO_CHANGE);
cek('bentrok lama dengan santri aktif tidak diblokir', nikLama.blockingMatch, null);

// 6. Nama + tanggal lahir sama dengan santri aktif → konfirmasi, bukan blokir.
const lahirSama = checkDuplicate(
  { nama: 'Orang Lain', tanggalLahir: '2014-01-01' },
  [{ ...AKTIF_LAIN, tanggalLahir: '2014-01-01' }]
);
cek('nama + tgl lahir warning', lahirSama.matches[0]?.severity, 'warning');
const konfirmasiLahir = decideDuplicateSave(lahirSama, {
  identifiersChanged: { nik: false, nis: false, nisn: false },
  identityChanged: true,
});
cek('nama + tgl lahir tidak diblokir', konfirmasiLahir.blockingMatch, null);
cek('nama + tgl lahir minta konfirmasi', konfirmasiLahir.confirmMatch?.type, 'name_birthdate');

// 7. Tidak ada match → simpan langsung.
const bersih = decideDuplicateSave(checkDuplicate({ nama: 'Nama Unik' }, []), FIELD_NO_CHANGE);
cek('tanpa match tanpa blokir', bersih.blockingMatch, null);
cek('tanpa match tanpa konfirmasi', bersih.confirmMatch, null);

if (failures > 0) {
  throw new Error(`${failures} cek duplikat-policy gagal`);
}
console.log('\nSemua cek duplikat-policy lolos');
