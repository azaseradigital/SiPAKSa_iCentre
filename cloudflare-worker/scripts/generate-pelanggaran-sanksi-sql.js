const fs = require('fs');
const path = require('path');

const BACKUP_PATH = path.resolve(__dirname, '../../rtdb-export-2026-09-23T08-55-26-470Z/__RTDB_FULL_EXPORT__.json');
console.log('Reading full RTDB export from:', BACKUP_PATH);

const data = JSON.parse(fs.readFileSync(BACKUP_PATH, 'utf8'));

function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return isNaN(val) ? 'NULL' : val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  return `'${String(val).replace(/'/g, "''")}'`;
}

// ── 1. PELANGGARAN (824 rows, chunked by 450) ───────────────────────────────
const pelEntries = Object.entries(data.pelanggaran || {});
console.log(`Generating SQL for ${pelEntries.length} pelanggaran in chunks...`);

const BATCH_SIZE = 450;
let chunkIndex = 1;
for (let i = 0; i < pelEntries.length; i += BATCH_SIZE) {
  const chunk = pelEntries.slice(i, i + BATCH_SIZE);
  let sql = `-- Pelanggaran Chunk ${chunkIndex}\n`;
  chunk.forEach(([key, p]) => {
    if (!p || typeof p !== 'object') return;
    sql += `INSERT OR REPLACE INTO pelanggaran (
      id, student_id, nama_santri, kelas, lembaga, jenis_pelanggaran,
      points_added, keterangan, pencatat_id, pencatat_nama, status,
      is_draft, is_deleted, deleted_at, deleted_by, tanggal, raw_json
    ) VALUES (
      ${escapeSql(key)},
      ${escapeSql(p.studentId || '')},
      ${escapeSql(p.namaSantri || '')},
      ${escapeSql(p.kelas || null)},
      ${escapeSql(p.lembaga || null)},
      ${escapeSql(p.jenisPelanggaran || 'Pelanggaran')},
      ${typeof p.pointsAdded === 'number' ? p.pointsAdded : 0},
      ${escapeSql(p.keterangan || null)},
      ${escapeSql(p.pencatatId || null)},
      ${escapeSql(p.pencatatNama || null)},
      ${escapeSql(p.status || 'applied')},
      ${p.isDraft ? 1 : 0},
      ${p.isDeleted ? 1 : 0},
      ${escapeSql(p.deletedAt || null)},
      ${escapeSql(p.deletedBy || null)},
      ${escapeSql(p.tanggal || new Date().toISOString())},
      ${escapeSql(JSON.stringify(p))}
    );\n`;
  });

  const sqlFile = path.resolve(__dirname, `insert-pelanggaran-${chunkIndex}.sql`);
  fs.writeFileSync(sqlFile, sql, 'utf8');
  console.log(`Wrote chunk ${chunkIndex} (${chunk.length} items) to ${sqlFile}`);
  chunkIndex++;
}

// ── 2. SANKSI RECORDS (55 rows) ─────────────────────────────────────────────
const sanksiEntries = Object.entries(data.sanksi_records || {});
console.log(`Generating SQL for ${sanksiEntries.length} sanksi_records...`);

let sanksiSql = '-- Sanksi Records Import\n';
sanksiEntries.forEach(([key, s]) => {
  if (!s || typeof s !== 'object') return;
  const createdAtStr = typeof s.createdAt === 'number' ? new Date(s.createdAt).toISOString() : (s.createdAt || new Date().toISOString());

  sanksiSql += `INSERT OR REPLACE INTO sanksi_records (
    id, student_id, student_name, threshold, trigger_points, description,
    status, kepala_note, note_updated_at, resolved_at, created_at, raw_json
  ) VALUES (
    ${escapeSql(key)},
    ${escapeSql(s.studentId || '')},
    ${escapeSql(s.studentName || '')},
    ${typeof s.threshold === 'number' ? s.threshold : null},
    ${typeof s.triggerPoints === 'number' ? s.triggerPoints : null},
    ${escapeSql(s.description || null)},
    ${escapeSql(s.status || 'pending')},
    ${escapeSql(s.kepalaNote || null)},
    ${escapeSql(s.noteUpdatedAt || null)},
    ${escapeSql(s.resolvedAt || null)},
    ${escapeSql(createdAtStr)},
    ${escapeSql(JSON.stringify(s))}
  );\n`;
});

const sanksiSqlFile = path.resolve(__dirname, 'insert-sanksi-records.sql');
fs.writeFileSync(sanksiSqlFile, sanksiSql, 'utf8');
console.log(`Wrote ${sanksiEntries.length} sanksi_records to ${sanksiSqlFile}`);

// ── 3. ARSIP SANKSI (3 rows) ────────────────────────────────────────────────
const arsipEntries = Object.entries(data.arsip_sanksi || {});
console.log(`Generating SQL for ${arsipEntries.length} arsip_sanksi...`);

let arsipSql = '-- Arsip Sanksi Import\n';
arsipEntries.forEach(([key, a]) => {
  if (!a || typeof a !== 'object') return;
  const createdAtStr = typeof a.createdAt === 'number' ? new Date(a.createdAt).toISOString() : (a.createdAt || new Date().toISOString());

  arsipSql += `INSERT OR REPLACE INTO arsip_sanksi (
    id, nama_santri, nis, tingkat, kelas, asrama, nama_wali, hp_wali,
    hubungan_wali, alamat_wali, jenis_pelanggaran, kronologi,
    poin_pelanggaran, total_poin, tahap_sanksi, tanggal_pertemuan,
    tanggal_skorsing_mulai, tanggal_skorsing_selesai, nama_musyrif,
    nama_kepala_sekolah, created_by, created_by_name, created_at, raw_json
  ) VALUES (
    ${escapeSql(key)},
    ${escapeSql(a.namaSantri || '')},
    ${escapeSql(a.nis || null)},
    ${escapeSql(a.tingkat || null)},
    ${escapeSql(a.kelas || null)},
    ${escapeSql(a.asrama || null)},
    ${escapeSql(a.namaWali || null)},
    ${escapeSql(a.hpWali || null)},
    ${escapeSql(a.hubunganWali || null)},
    ${escapeSql(a.alamatWali || null)},
    ${escapeSql(a.jenisPelanggaran || null)},
    ${escapeSql(a.kronologi || null)},
    ${typeof a.poinPelanggaran === 'number' ? a.poinPelanggaran : null},
    ${typeof a.totalPoin === 'number' ? a.totalPoin : null},
    ${escapeSql(a.tahapSanksi || null)},
    ${escapeSql(a.tanggalPertemuan || null)},
    ${escapeSql(a.tanggalSkorsingMulai || null)},
    ${escapeSql(a.tanggalSkorsingSelesai || null)},
    ${escapeSql(a.namaMusyrif || null)},
    ${escapeSql(a.namaKepalaSekolah || null)},
    ${escapeSql(a.createdBy || null)},
    ${escapeSql(a.createdByName || null)},
    ${escapeSql(createdAtStr)},
    ${escapeSql(JSON.stringify(a))}
  );\n`;
});

const arsipSqlFile = path.resolve(__dirname, 'insert-arsip-sanksi.sql');
fs.writeFileSync(arsipSqlFile, arsipSql, 'utf8');
console.log(`Wrote ${arsipEntries.length} arsip_sanksi to ${arsipSqlFile}`);

console.log('Tahap 3 SQL Generation completed successfully!');
