const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const dumpPath = path.resolve(__dirname, '../../rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json');
const data = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));

function escapeSql(str) {
  if (str === null || str === undefined) return 'NULL';
  if (typeof str === 'number' || typeof str === 'boolean') return str ? 1 : 0;
  return "'" + String(str).replace(/'/g, "''") + "'";
}

const sqlLines = [];

// 1. ijazah_config
const ijazahConfig = data.ijazah_config || {};
for (const [id, item] of Object.entries(ijazahConfig)) {
  const nomorAwal = item.nomor_awal || 1;
  const prefix = item.prefix || '';
  const rawJson = JSON.stringify(item);
  sqlLines.push(
    `INSERT OR REPLACE INTO ijazah_config (id, nomor_awal, prefix, raw_json, updated_at) VALUES (${escapeSql(id)}, ${nomorAwal}, ${escapeSql(prefix)}, ${escapeSql(rawJson)}, datetime('now'));`
  );
}

// 2. ijazah_records
const ijazahRecords = data.ijazah_records || {};
for (const [studentId, item] of Object.entries(ijazahRecords)) {
  const nomorUrut = item.nomor_urut || 'NULL';
  const nomorIjazah = item.nomor_ijazah || '';
  const studentName = item.student_name || '';
  const kelas = item.kelas || '';
  const lembaga = item.lembaga || '';
  const tahunAjaran = item.tahun_ajaran || '2025/2026';
  const tanggalTerbit = item.tanggal_terbit || '';
  const tanggalTerbitHijriyah = item.tanggal_terbit_hijriyah || '';
  const rawJson = JSON.stringify(item);

  sqlLines.push(
    `INSERT OR REPLACE INTO ijazah_records (student_id, nomor_urut, nomor_ijazah, student_name, kelas, lembaga, tahun_ajaran, tanggal_terbit, tanggal_terbit_hijriyah, raw_json, updated_at) VALUES (${escapeSql(studentId)}, ${nomorUrut}, ${escapeSql(nomorIjazah)}, ${escapeSql(studentName)}, ${escapeSql(kelas)}, ${escapeSql(lembaga)}, ${escapeSql(tahunAjaran)}, ${escapeSql(tanggalTerbit)}, ${escapeSql(tanggalTerbitHijriyah)}, ${escapeSql(rawJson)}, datetime('now'));`
  );
}

const outPath = path.resolve(__dirname, 'insert-ijazah.sql');
fs.writeFileSync(outPath, sqlLines.join('\n'), 'utf8');
console.log(`Generated ${sqlLines.length} SQL lines to ${outPath}`);
