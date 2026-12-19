/**
 * Cek: pencocokan nama & identitas staf saat sinkronisasi Hijrah.
 * Jalankan: npm run check:cocok-staf
 */
import {
  isSameStaffName,
  identitasStafSama,
  cocokStafHijrah,
  cleanStaffName,
  niyBersih,
} from './cocok-staf.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

// ── Regresi: dua guru berbeda berbagi satu kata nama ────────────────────────
cek(
  '"Nur Azizah" BUKAN "Lia Alfiana Azizah, S.Pd."',
  !isSameStaffName('Nur Azizah', 'Lia Alfiana Azizah, S.Pd.')
);
cek(
  '"Nur Azizah" cocok dengan "Nur Azizah Fitri" (kata tambahan), tapi tidak dilebur otomatis',
  isSameStaffName('Nur Azizah', 'Nur Azizah Fitri')
);
cek(
  '"Nur Azizah" BUKAN "Nurrahma Firmania, S.Pd.I"',
  !isSameStaffName('Nur Azizah', 'Nurrahma Firmania, S.Pd.I')
);
cek('"Nur Azizah" BUKAN "Siti Aziza"', !isSameStaffName('Nur Azizah', 'Siti Aziza'));
cek(
  '"M. Ananda Aulia" BUKAN "Aulia Aprillia, S.Pd."',
  !isSameStaffName('M. Ananda Aulia', 'Aulia Aprillia, S.Pd.')
);

// ── Nama orang yang sama tetap cocok ─────────────────────────────────────────
cek('"Nur Azizah" = "Nur Azizah, S.Pd."', isSameStaffName('Nur Azizah', 'Nur Azizah, S.Pd.'));
cek('"Nur Azizah" = "Ustadzah Nur Azizah"', isSameStaffName('Nur Azizah', 'Ustadzah Nur Azizah'));
cek('"Lia Azizah" = "Lia Alfiana Azizah, S.Pd."', isSameStaffName('Lia Azizah', 'Lia Alfiana Azizah, S.Pd.'));
cek('"M Yunus" = "Muhammad Yunus"', isSameStaffName('M Yunus', 'Muhammad Yunus'));
cek('"Basrial" = "Basrial, S.Pd."', isSameStaffName('Basrial', 'Basrial, S.Pd.'));
cek('nama kosong tidak cocok', !isSameStaffName('', 'Nur Azizah') && !isSameStaffName(null, 'Nur Azizah'));

// ── Penggabungan duplikat hanya untuk identitas yang benar-benar sama ────────
const nur = { id: 'staff_1', name: 'Nur Azizah', niy: null };
const lia = { id: '-OviMmt', name: 'Lia Alfiana Azizah, S.Pd.', niy: '200303170720252242' };
const nurLama = { id: '-OldNur', name: 'Nur Azizah, S.Pd.', niy: null };
const nurLain = { id: '-Other', name: 'Nur Azizah', niy: '999999' };
const nurBerniy = { id: '-NurNiy', name: 'Nur Azizah', niy: '111111' };

cek('baris nama persis sama (satu tanpa NIY) boleh dilebur', identitasStafSama(nurLama, nur));
cek(
  'baris nama sama dan NIY sama boleh dilebur',
  identitasStafSama({ id: 'x', name: 'Nur Azizah, S.Pd.', niy: '777' }, { id: 'y', name: 'Nur Azizah', niy: '777' })
);
cek(
  'NIY sama tapi nama beda TIDAK boleh dilebur',
  !identitasStafSama({ id: 'x', name: 'Nama Beda', niy: '777' }, { id: 'y', name: 'Nama Lain', niy: '777' })
);
cek('id Hijrah sama boleh dilebur', identitasStafSama({ id: 'uuid-1', name: 'A' }, { id: 'uuid-1', name: 'B' }));
cek('nama mirip tapi beda orang TIDAK boleh dilebur', !identitasStafSama(lia, nur));
cek('nama sama tapi NIY berbeda TIDAK boleh dilebur', !identitasStafSama(nurLain, nurBerniy));

// ── Pencocokan pegawai Hijrah ke baris D1 ────────────────────────────────────
cek(
  'Nur Azizah (NIP 200303…) cocok dengan barisnya sendiri tanpa NIY',
  cocokStafHijrah({ id: 'h-nur', name: 'Nur Azizah', nip: '200303170720252242' }, nur)
);
cek(
  'Nur Azizah TIDAK mengklaim baris Lia yang salah menyimpan NIP Nur',
  !cocokStafHijrah({ id: 'h-nur', name: 'Nur Azizah', nip: '200303170720252242' }, lia)
);
cek(
  'Lia (NIP 199908…) TIDAK mengklaim baris lama yang ber-NIY Nur',
  !cocokStafHijrah({ id: 'h-lia', name: 'Lia Alfiana Azizah, S.Pd.', nip: '199908210320222102' }, lia)
);
cek(
  'Lia (NIP 199908…) cocok dengan baris Lia ber-NIY sama',
  cocokStafHijrah(
    { id: 'h-lia', name: 'Lia Alfiana Azizah, S.Pd.', nip: '199908210320222102' },
    { id: 'y', name: 'Lia Alfiana Azizah, S.Pd.', niy: '199908210320222102' }
  )
);
cek(
  'baris ber-NIY lain tidak cocok walau namanya mirip',
  !cocokStafHijrah({ id: 'h-a', name: 'Nur Azizah', nip: '111' }, { id: 'z', name: 'Nur Azizah', niy: '222' })
);
cek(
  'id Hijrah sama menang atas nama yang berbeda',
  cocokStafHijrah({ id: 'same-id', name: 'Nur Azizah', nip: '111' }, { id: 'same-id', name: 'Nama Lama', niy: null })
);

// ── NIY placeholder dianggap kosong, bukan nomor nyata ───────────────────────
cek('niyBersih("-") kosong', niyBersih('-') === '' && niyBersih(' — ') === '');
cek('niyBersih menjaga nomor nyata', niyBersih(' 200304260720261281 ') === '200304260720261281');
cek(
  'baris Rendi ber-NIY "-" boleh dilebur dengan baris primer ber-NIY nyata',
  identitasStafSama(
    { id: '-OxcHLnWBpVNi4E30IXS', name: 'RENDI', niy: '-' },
    { id: 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca', name: 'Rendi', niy: '200304260720261281' }
  )
);
cek(
  'pegawai Hijrah cocok dengan baris lama ber-NIY "-"',
  cocokStafHijrah(
    { id: 'da2111f5-fbb9-4a04-9ba2-8445fb3b69ca', name: 'Rendi', nip: '200304260720261281' },
    { id: '-OxcHLnWBpVNi4E30IXS', name: 'RENDI', niy: '-' }
  )
);
cek(
  'baris placeholder NIP Hijrah tidak dianggap bertabrakan',
  cocokStafHijrah({ id: 'h-x', name: 'Rendi', nip: '-' }, { id: 'y', name: 'Rendi', niy: '200304260720261281' })
);

// ── Nama bersih tetap mempertahankan penanda gelar di nama asli ──────────────
cek('nama bersih "Nur Azizah, S.Pd." = "nur azizah"', cleanStaffName('Nur Azizah, S.Pd.') === 'nur azizah');

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exitCode = 1;
} else {
  console.log('\nSemua cek pencocokan staf lolos');
}
