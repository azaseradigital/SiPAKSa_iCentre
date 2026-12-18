/**
 * Cek: deny list per guru pada evaluasi rule akses menu.
 * Jalankan: npm run check:menu-deny
 */
import {
  evaluasiRuleMenu,
  identitasAdaDiDaftar,
  userDicabutDariRule,
  type RuleAksesMenu,
} from './menuRuleAkses.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

const guru = { email: 'Guru@Contoh.com', displayName: 'Ustadz Fulan', uid: 'uid-fulan' };

const ruleTerbuka: RuleAksesMenu = {
  allowed_roles: ['all'],
  exclude_institutions: [],
  allowed_users: [],
  denied_users: [],
};
const ruleDicabut: RuleAksesMenu = {
  ...ruleTerbuka,
  denied_users: ['GURU@contoh.com'],
};
const ruleDicabutSekaligusWhitelist: RuleAksesMenu = {
  ...ruleTerbuka,
  allowed_users: ['guru@contoh.com'],
  denied_users: ['uid-fulan'],
};
const ruleHarmonis: RuleAksesMenu = {
  allowed_roles: ['guru'],
  exclude_institutions: [],
  allowed_users: ['guru@contoh.com'],
};

// ── Pencocokan identitas ─────────────────────────────────────────────────────
cek('cocok lewat email (beda kapital)', identitasAdaDiDaftar(['GURU@contoh.com'], guru));
cek('cocok lewat nama', identitasAdaDiDaftar(['ustadz fulan'], guru));
cek('cocok lewat uid', identitasAdaDiDaftar(['UID-FULAN'], guru));
cek('daftar kosong / null aman', !identitasAdaDiDaftar([], guru) && !identitasAdaDiDaftar(null, guru));
cek('entri kosong tidak cocok', !identitasAdaDiDaftar(['   '], guru));
cek('user kosong tidak cocok', !identitasAdaDiDaftar(['guru@contoh.com'], null));

// ── Deny menang atas role & whitelist ───────────────────────────────────────
cek('rule terbuka mengizinkan role all', evaluasiRuleMenu(ruleTerbuka, ['guru'], 'SDITA', guru));
cek('deny mencabut akses walau role all', !evaluasiRuleMenu(ruleDicabut, ['guru'], 'SDITA', guru));
cek('deny mencabut walau ada di whitelist', !evaluasiRuleMenu(ruleDicabutSekaligusWhitelist, ['guru'], 'SDITA', guru));
cek('guru lain tetap boleh di rule deny', evaluasiRuleMenu(ruleDicabut, ['guru'], 'SDITA', { email: 'lain@contoh.com' }));
cek('status dicabut terdeteksi terpisah', userDicabutDariRule(ruleDicabut, ['guru'], guru));

// ── Super Admin kebal deny ──────────────────────────────────────────────────
cek('Super Admin tidak terdeteksi dicabut', !userDicabutDariRule(ruleDicabut, ['super_admin'], guru));
cek('Super Admin tetap boleh di rule deny', evaluasiRuleMenu(ruleDicabut, ['super_admin'], 'SDITA', guru));

// ── Jalur lama tetap utuh ───────────────────────────────────────────────────
cek('whitelist menang atas role yang tidak memuat', evaluasiRuleMenu(ruleHarmonis, ['admin'], 'SDITA', guru));
cek('role tidak cocok tanpa whitelist ditolak', !evaluasiRuleMenu(
  { ...ruleHarmonis, allowed_users: [] },
  ['admin'],
  'SDITA',
  guru,
));
cek('institusi dikecualikan lolos', evaluasiRuleMenu(
  { allowed_roles: ['admin'], exclude_institutions: ['SDITA'], allowed_users: [] },
  ['guru'],
  'SDITA',
  guru,
));
cek('none menolak semua selain Super Admin', !evaluasiRuleMenu(
  { allowed_roles: ['none'], exclude_institutions: [], allowed_users: [] },
  ['guru'],
  'SDITA',
  guru,
));
cek('tanpa user identitas, deny tidak berlaku', evaluasiRuleMenu(ruleDicabut, ['guru'], 'SDITA', null));

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exitCode = 1;
} else {
  console.log('\nSemua cek deny list menu lolos');
}
