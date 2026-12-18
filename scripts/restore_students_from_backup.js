const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const backupPath = path.resolve(__dirname, '../rtdb-export-2026-09-23T08-55-26-470Z/students.json');
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return isNaN(val) ? 'NULL' : String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

function resolveTingkat(s, kelas) {
  let ting = (s.tingkat || s.lembaga || s.institution || (s.tahfidz && s.tahfidz.lembaga) || '').toUpperCase().trim();
  if (ting === 'MTA' || ting.includes('MTA')) return 'MTA';
  if (ting === 'SDITA' || ting.includes('SD')) return 'SDITA';
  if (ting === 'SMPITA' || ting.includes('SMP')) return 'SMPITA';
  if (ting === 'SMAITA' || ting.includes('SMA')) return 'SMAITA';

  const k = (kelas || '').toUpperCase().trim();
  if (k.startsWith('MTA')) return 'MTA';
  if (['1','2','3','4','5','6'].some(x => k.startsWith(x))) return 'SDITA';
  if (['7','8','9'].some(x => k.startsWith(x))) return 'SMPITA';
  if (['10','11','12'].some(x => k.startsWith(x))) return 'SMAITA';
  return ting || 'SDITA';
}

function normalizeStatus(st) {
  if (!st) return 'Aktif';
  const lower = String(st).toLowerCase().trim();
  if (lower === 'aktif' || lower === 'active') return 'Aktif';
  if (lower === 'lulus') return 'Lulus';
  if (lower === 'keluar') return 'Keluar';
  if (lower.includes('non') || lower.includes('tidak')) return 'Non-Aktif';
  return st.charAt(0).toUpperCase() + st.slice(1);
}

const statements = [];
let count = 0;

for (const [id, s] of Object.entries(backup)) {
  if (!s || typeof s !== 'object' || !s.nama) continue;

  const kelas = (s.kelas || (s.tahfidz && s.tahfidz.kelas) || '').trim();
  const tingkat = resolveTingkat(s, kelas);
  const status = normalizeStatus(s.status);
  const jk = s.jenisKelamin || (s.gender === 'Laki-laki' ? 'L' : (s.gender === 'Perempuan' ? 'P' : null));
  const guru = s.guruHalaqah || (s.tahfidz && s.tahfidz.guruHalaqoh) || null;
  const halaqah = s.namaHalaqah || null;
  const totalHafalan = parseFloat(s.totalHafalan || (s.tahfidz && s.tahfidz.totalHafalan) || 0) || 0;
  const targetJuz = parseFloat(s.targetJuz) || null;
  const dormitory = s.dormitory || 'Non Asrama';
  const points = parseFloat(s.points) || 0;
  const ayah = s.namaAyah || s.ayah || null;
  const ibu = s.namaIbu || s.ibu || null;
  const hp = s.hpOrtu || s.phone || null;
  const createdAt = s.createdAt || '2026-09-23T08:55:26.000Z';
  const updatedAt = s.updatedAt || '2026-09-23T08:55:26.000Z';

  const sql = `INSERT OR REPLACE INTO students (
    id, nama, nis, nisn, nik, jenisKelamin,
    kelas, tingkat, angkatan,
    namaHalaqah, guruHalaqah, totalHafalan, targetJuz,
    dormitory, points, tempatLahir, tanggalLahir, alamat,
    namaAyah, namaIbu, hpOrtu, nfcUid, id_santri, noTes,
    status, createdAt, updatedAt
  ) VALUES (
    ${escapeSql(id)},
    ${escapeSql(s.nama)},
    ${escapeSql(s.nis || null)},
    ${escapeSql(s.nisn || null)},
    ${escapeSql(s.nik || null)},
    ${escapeSql(jk)},
    ${escapeSql(kelas)},
    ${escapeSql(tingkat)},
    ${escapeSql(s.angkatan ? String(s.angkatan) : null)},
    ${escapeSql(halaqah)},
    ${escapeSql(guru)},
    ${escapeSql(totalHafalan)},
    ${escapeSql(targetJuz)},
    ${escapeSql(dormitory)},
    ${escapeSql(points)},
    ${escapeSql(s.tempatLahir || null)},
    ${escapeSql(s.tanggalLahir || null)},
    ${escapeSql(s.alamat || null)},
    ${escapeSql(ayah)},
    ${escapeSql(ibu)},
    ${escapeSql(hp)},
    ${escapeSql(s.nfcUid || null)},
    ${escapeSql(s.id_santri || null)},
    ${escapeSql(s.noTes || null)},
    ${escapeSql(status)},
    ${escapeSql(createdAt)},
    ${escapeSql(updatedAt)}
  );`;

  statements.push(sql);
  count++;
}

console.log(`Generated ${count} SQL statements.`);

// Split into batches of 200 statements
const BATCH_SIZE = 200;
const tempDir = path.resolve(__dirname, 'temp_sql');
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

const files = [];
for (let i = 0; i < statements.length; i += BATCH_SIZE) {
  const chunk = statements.slice(i, i + BATCH_SIZE);
  const filePath = path.join(tempDir, `batch_${Math.floor(i / BATCH_SIZE) + 1}.sql`);
  fs.writeFileSync(filePath, chunk.join('\n'), 'utf8');
  files.push(filePath);
}

console.log(`Wrote ${files.length} batch files. Executing via wrangler d1 execute...`);

const workerDir = path.resolve(__dirname, '../cloudflare-worker');
for (let idx = 0; idx < files.length; idx++) {
  const file = files[idx];
  const relativeFile = path.relative(workerDir, file).replace(/\\/g, '/');
  console.log(`Executing batch ${idx + 1}/${files.length} (${relativeFile})...`);
  try {
    const cmd = `npx wrangler d1 execute sipaksa --remote --file="${relativeFile}"`;
    execSync(cmd, { cwd: workerDir, stdio: 'inherit' });
    console.log(`Batch ${idx + 1} succeeded.`);
  } catch (err) {
    console.error(`Batch ${idx + 1} failed:`, err.message);
    process.exit(1);
  }
}

// Clean up temp sql
for (const file of files) {
  fs.unlinkSync(file);
}
fs.rmdirSync(tempDir);

console.log('All batches executed successfully!');
