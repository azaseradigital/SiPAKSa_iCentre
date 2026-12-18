/**
 * generate-sql-from-json.js
 * Convert Firebase JSON export → SQL INSERT file
 * yang langsung bisa dijalankan via wrangler d1 execute
 *
 * Jalankan:
 *   node scripts/generate-sql-from-json.js
 *
 * Output:
 *   scripts/insert-students.sql  ← siap di-execute ke D1
 */

const fs   = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const TODAY = new Date().toISOString().split('T')[0];
// Prioritas: (1) path manual dari CLI, (2) backup firebase-backup hari ini,
//            (3) backup terbaru di folder backups/, (4) file legacy reverted_students_2025.json
const INPUTS = [
  path.resolve(PROJECT_ROOT, `firebase-backup/backups/${TODAY}/students-${TODAY}.json`),
  path.resolve(__dirname, '../reverted_students_2025.json'),
  path.resolve(PROJECT_ROOT, 'reverted_students_2025.json'),
  path.resolve(__dirname, '../../../icentre attauhid/reverted_students_2025.json').replace(/\\/g, '/'),
];
const OUTPUT = path.resolve(__dirname, 'insert-students.sql');

// ─── Helper ───────────────────────────────────────────────────────────────────

function esc(v) {
  if (v === null || v === undefined) return 'NULL';
  // Jangan escape string literal "null" / "NULL" biar jadi SQL NULL
  if (typeof v === 'string' && (v === '' || v.toLowerCase() === 'null')) return 'NULL';
  // Convert number jadi number literal (bukan di-quote)
  if (typeof v === 'number' && !Number.isNaN(v)) return String(v);
  // Boolean: 0 / 1
  if (typeof v === 'boolean') return v ? '1' : '0';
  const s = String(v).replace(/'/g, "''");
  return `'${s}'`;
}

function formatInst(v) {
  const s = String(v || '').trim().toUpperCase();
  if (s === 'SMP') return 'SMPITA';
  if (s === 'SMA') return 'SMAITA';
  return s;
}

function normalizeStatus(v) {
  if (!v) return 'Aktif';
  const s = String(v).trim().toLowerCase();
  if (s === 'aktif' || s === 'active') return 'Aktif';
  if (s === 'nonaktif' || s === 'non-aktif' || s === 'non_aktif' || s === 'inactive' || s === 'tidak aktif') return 'Non-Aktif';
  if (s === 'lulus') return 'Lulus';
  if (s === 'alumni' || s === 'alumnus') return 'Alumni';
  if (s === 'keluar') return 'Keluar';
  return String(v).trim();
}

function toNullable(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') {
    const s = v.trim();
    if (s === '' || s.toLowerCase() === 'null') return null;
    return s;
  }
  if (typeof v === 'number') return Number.isNaN(v) ? null : v;
  return v;
}

function normalizeStudent(id, val) {
  if (!val || typeof val !== 'object') return null;
  // Support nested format: {id, data:{...}} (backup backupService/firebase-backup)
  const source = val.data && typeof val.data === 'object' ? val.data : val;
  const finalId = String(source.id || val.id || id || '').trim();
  if (!finalId || !toNullable(source.nama)) return null;
  const kelasRaw = toNullable(source.kelas) || '';
  const kelas = String(kelasRaw).trim().toUpperCase().replace(/^KELAS\s+/i, '').trim();
  const tingkat = formatInst(source.lembaga || source.tingkat || source.institution || '');
  const pointsRaw = toNullable(source.points);
  return {
    id: finalId,
    nama:         String(toNullable(source.nama) || '').trim(),
    nis:          toNullable(source.nis   || source.NIS),
    nisn:         toNullable(source.nisn  || source.NISN),
    nik:          toNullable(source.nik   || source.NIK),
    jenisKelamin: toNullable(source.jenisKelamin || source.JK || source.jk),
    kelas,
    tingkat,
    angkatan:     toNullable(source.angkatan),
    namaHalaqah:  toNullable(source.namaHalaqah),
    guruHalaqah:  toNullable(source.guruHalaqah),
    totalHafalan: source.totalHafalan != null ? Number(source.totalHafalan) : null,
    targetJuz:    source.targetJuz    != null ? Number(source.targetJuz)    : null,
    dormitory:    toNullable(source.dormitory) || 'Non Asrama',
    points:       pointsRaw != null ? Number(pointsRaw) : 0,
    tempatLahir:  toNullable(source.tempatLahir),
    tanggalLahir: toNullable(source.tanggalLahir),
    alamat:       toNullable(source.alamat),
    namaAyah:     toNullable(source.namaAyah),
    namaIbu:      toNullable(source.namaIbu),
    hpOrtu:       toNullable(source.hpOrtu),
    nfcUid:       toNullable(source.nfcUid || source.nfc_uid || source.nfcID || source.cardUid),
    id_santri:    toNullable(source.id_santri || source.idSantri || source.noInduk),
    noTes:        toNullable(source.noTes || source.no_test || source.noTesMasuk),
    status:       normalizeStatus(source.status),
    createdAt:    toNullable(source.createdAt),
    updatedAt:    toNullable(source.updatedAt) || new Date().toISOString(),
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

function main() {
  // Cari input file
  let inputFile = null;
  for (const p of INPUTS) {
    if (fs.existsSync(p)) { inputFile = p; break; }
  }
  if (!inputFile) {
    // Minta path manual
    const manual = process.argv[2];
    if (manual && fs.existsSync(manual)) inputFile = manual;
    else {
      console.error('❌ File tidak ditemukan. Jalankan dengan:');
      console.error('   node scripts/generate-sql-from-json.js <path-to-json>');
      process.exit(1);
    }
  }

  console.log(`📂 Input : ${inputFile}`);
  console.log(`📄 Output: ${OUTPUT}\n`);

  const raw  = JSON.parse(fs.readFileSync(inputFile, 'utf8'));

  // Detect format dan extract array student:
  //   A. Modern backup: { documents: [ {id, data:{...}}, ... ] }
  //   B. Legacy RTDB:   { students: { <id>: {...}, ... } }
  //   C. RTDB root:     { <id>: {...}, ... }
  //   D. Plain array:   [ {...}, ... ]
  let rawList = [];
  if (Array.isArray(raw)) {
    rawList = raw.map((v, i) => ({ id: v.id || String(i), data: v }));
  } else if (Array.isArray(raw.documents)) {
    rawList = raw.documents;
  } else if (raw.students && typeof raw.students === 'object') {
    rawList = Object.entries(raw.students).map(([id, data]) => ({ id, data }));
  } else if (typeof raw === 'object' && raw) {
    rawList = Object.entries(raw).map(([id, data]) => ({ id, data }));
  }

  const students = rawList
    .map((entry) => normalizeStudent(entry.id || entry, entry.data || entry))
    .filter(Boolean);

  console.log(`✅ ${students.length} santri valid\n`);

  // Generate SQL
  const lines = [
    '-- Auto-generated by generate-sql-from-json.js',
    `-- Generated at: ${new Date().toISOString()}`,
    `-- Records: ${students.length}`,
    '',
  ];

  for (const s of students) {
    lines.push(
      `INSERT OR IGNORE INTO students ` +
      `(id, nama, nis, nisn, nik, jenisKelamin, kelas, tingkat, angkatan, ` +
      `namaHalaqah, guruHalaqah, totalHafalan, targetJuz, dormitory, points, ` +
      `tempatLahir, tanggalLahir, alamat, namaAyah, namaIbu, hpOrtu, ` +
      `nfcUid, id_santri, noTes, status, createdAt, updatedAt) VALUES (` +
      [
        esc(s.id), esc(s.nama), esc(s.nis), esc(s.nisn), esc(s.nik),
        esc(s.jenisKelamin), esc(s.kelas), esc(s.tingkat), esc(s.angkatan),
        esc(s.namaHalaqah), esc(s.guruHalaqah),
        s.totalHafalan != null ? s.totalHafalan : 'NULL',
        s.targetJuz    != null ? s.targetJuz    : 'NULL',
        esc(s.dormitory), s.points,
        esc(s.tempatLahir), esc(s.tanggalLahir), esc(s.alamat),
        esc(s.namaAyah), esc(s.namaIbu), esc(s.hpOrtu),
        esc(s.nfcUid), esc(s.id_santri), esc(s.noTes),
        esc(s.status), esc(s.createdAt), esc(s.updatedAt),
      ].join(', ') +
      `);`
    );
  }

  fs.writeFileSync(OUTPUT, lines.join('\n') + '\n');
  const sizeKB = (fs.statSync(OUTPUT).size / 1024).toFixed(1);

  console.log(`✅ SQL file: ${OUTPUT}`);
  console.log(`   Size    : ${sizeKB} KB`);
  console.log(`   Records : ${students.length} INSERT statements\n`);
  console.log('Langkah selanjutnya:');
  console.log('  1. Local : npx wrangler d1 execute sipaksa --local --file=scripts/insert-students.sql');
  console.log('  2. Remote: npx wrangler d1 execute sipaksa --remote --file=scripts/insert-students.sql');
}

main();
