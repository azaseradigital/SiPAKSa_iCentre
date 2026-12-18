const INTERNAL_TOKEN_RE = /\b(tauhid|attauhid|sdita|smpita|smaita|tkta|mta)\b/;
const classify = (asal: string) => INTERNAL_TOKEN_RE.test(String(asal).toLowerCase());

// Semua nilai sekolahAsal yang ada di D1 produksi (93 kombinasi), dengan
// harapan: 62 internal (memuat Tauhid/TKTA) vs 6 sekolah Al-Qudwah yang
// selama ini salah diklasifikasikan sebagai Alumni.
const EKSTERNAL = [
  '', '-', 'Ababil School House', 'As Sunnah', 'Kb/TK Terpadu Siti Khadijah',
  'Les Di Ruang Babel', 'Les Rumba Inah', "MA'had Tahfizh Al Qur'an As Sunah Pangkalpinang",
  'MIN 2 Bangka', 'MTs Biru', 'Mis Hidayatussalikin',
  'Mulazamah Rumah Quran Dan Bahasa Arab Musa', 'PAUD IT Muthmainnah',
  'PAUD Qur’an Ayyub', 'PAUD Terpadu Ar Rahmah', 'PAUD/TK Paramarta', 'Permata Sunnah',
  'RA Nurul Ihsan Baturusa', 'Rq Ayyub Pangkalpinang', "Rumah Qur'an Ayyub",
  'Rumah Quran Ayub', 'SD Darul Adzkar Islamic School', 'SD IT Bic Mentok',
  'SD N 23 Pangkalpinang', 'SD N 37', 'SD Negeri 1 Payung', 'SD Negeri 2 Lepae',
  'SD Negeri 2 Lepar', 'SDIT Al Qudwah', 'SDIT Alqudwah', 'SMP Tahfizh Hidayatullah Bangka Belitung',
  'SMPIT Al Qudwah', 'SMPIT Al-Qudwah', 'Sdn15 Sungailiat',
  'Sekolah Tahfizh Plus MI Khoiru Ummah Pangkalpinang', 'Smart School', 'TK Al Ihsan',
  'TK Albina', 'TK Ar Rahmah', 'TK Arrahmah', 'TK Assunah', 'TK Berlian Pangkalpinang',
  'TK Brilian', 'TK Darul Adzkar Islamic School', 'TK IT Al-Mansyur',
  'TK Negeri 7 Pangkalpinang', 'TK Nurul Ikhsan Baturusa', 'TK Pembina 2 Pangkalan Baru',
  'TK Permata Sunnah Pangkalpinang', "TK Qur'an Ayub", 'TK Siti Khadijah', 'TK Thoriiqul Jannah',
  'TK. Lopan', 'TK/PAUD Quran Ayyub', 'Taud Saqu An Najm', 'Taud Saqu An Najm Pangkalpinang',
  'Tka Asyifa',
];

const INTERNAL = [
  'At Tauhid', 'At-Tauhid', 'SD At Tauhid', 'SD At-Tauhid', 'SD IT At Tauhid',
  'SD IT Attauhid', 'SD Islam At Tauhid', 'SD Islam Tahfihz Al-Quran At Tauhid',
  'SD Islam Tahfizh Al-Quran At-Tauhid Pangkal Pinang', 'SD Ita- Attauhid',
  'SDIT At Tauhid', 'SDIT At-Tauhid Pangkalpinang', 'SDIT Attauhid', 'SMP At-Tauhid',
  'SMP IT At Tauhid', 'SMP IT Attauhid', 'SMP Ita At Tauhid', 'SMP Ita At-Attauhid',
  'SMPIT At-Tauhid', 'Sdita At Tauhid', 'Sdita At Tauhid Pangkalpinang', 'Sdita At-Tauhid',
  'Sdita At-Tauhid Pangkalpinang', 'Sdita Attauhid', 'Smpita At Tauhid',
  'Smpita At Tauhid Pangkalpinang', 'TK At Tauhid', 'TK At-Tauhid', 'TK Attauhid',
  'TK Tahfidz Alquran At Tauhid Pangkal Pinang', 'TK Tahfidz At Tauhid', 'TK.Attauhid',
  'Tkta At Tauhid Pangkalpinang', 'Tkta At-Tauhid Pangkalpinang',
];

let gagal = 0;
for (const v of INTERNAL) {
  if (!classify(v)) { console.log('LOSOS internal:', JSON.stringify(v)); gagal++; }
}
for (const v of EKSTERNAL) {
  if (classify(v)) { console.log('TERLALU internal:', JSON.stringify(v)); gagal++; }
}
console.log(`${INTERNAL.length} internal + ${EKSTERNAL.length} eksternal, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
