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

// ── 1. ABSENSI SANTRI (899 rows) ────────────────────────────────────────────
const absEntries = Object.entries(data.absensi || {});
console.log(`Generating SQL for ${absEntries.length} absensi santri in chunks...`);

const BATCH_SIZE = 450;
let chunkIndex = 1;
for (let i = 0; i < absEntries.length; i += BATCH_SIZE) {
  const chunk = absEntries.slice(i, i + BATCH_SIZE);
  let sql = `-- Absensi Santri Chunk ${chunkIndex}\n`;
  chunk.forEach(([key, a]) => {
    if (!a || typeof a !== 'object') return;
    sql += `INSERT OR REPLACE INTO absensi_santri (
      id, student_id, nama_santri, kelas, lembaga, dormitory,
      aktivitas, sub_aktivitas, guru_halaqah, status, jam_masuk,
      tanggal, raw_json
    ) VALUES (
      ${escapeSql(key)},
      ${escapeSql(a.studentId || '')},
      ${escapeSql(a.namaSantri || '')},
      ${escapeSql(a.kelas || null)},
      ${escapeSql(a.lembaga || null)},
      ${escapeSql(a.dormitory || null)},
      ${escapeSql(a.aktivitas || null)},
      ${escapeSql(a.subAktivitas || null)},
      ${escapeSql(a.guruHalaqah || null)},
      ${escapeSql(a.status || 'Hadir')},
      ${escapeSql(a.jamMasuk || null)},
      ${escapeSql(a.tanggal || new Date().toISOString())},
      ${escapeSql(JSON.stringify(a))}
    );\n`;
  });

  const sqlFile = path.resolve(__dirname, `insert-absensi-${chunkIndex}.sql`);
  fs.writeFileSync(sqlFile, sql, 'utf8');
  console.log(`Wrote chunk ${chunkIndex} (${chunk.length} items) to ${sqlFile}`);
  chunkIndex++;
}

// ── 2. STAFF ATTENDANCE (363 rows) ──────────────────────────────────────────
const staffAttEntries = Object.entries(data.staffAttendance || {});
let staffAttSql = '-- Staff Attendance Import\n';
let staffAttCount = 0;

staffAttEntries.forEach(([dateKey, usersMap]) => {
  if (!usersMap || typeof usersMap !== 'object') return;
  Object.entries(usersMap).forEach(([uidKey, record]) => {
    if (!record || typeof record !== 'object') return;
    const recId = `${dateKey}_${uidKey}`;
    staffAttSql += `INSERT OR REPLACE INTO staff_attendance (
      id, uid, user_name, user_role, user_position, date,
      check_in, check_out, raw_json
    ) VALUES (
      ${escapeSql(recId)},
      ${escapeSql(record.uid || uidKey)},
      ${escapeSql(record.userName || record.name || uidKey)},
      ${escapeSql(record.userRole || record.role || null)},
      ${escapeSql(record.userPosition || record.position || null)},
      ${escapeSql(record.date || dateKey)},
      ${escapeSql(record.checkIn || null)},
      ${escapeSql(record.checkOut || null)},
      ${escapeSql(JSON.stringify(record))}
    );\n`;
    staffAttCount++;
  });
});

const staffAttFile = path.resolve(__dirname, 'insert-staff-attendance.sql');
fs.writeFileSync(staffAttFile, staffAttSql, 'utf8');
console.log(`Wrote ${staffAttCount} staff_attendance records to ${staffAttFile}`);

// ── 3. PIKET ATTENDANCE (637 rows, chunked by 350) ──────────────────────────
const piketEntries = Object.entries(data.piketAttendance || {});
const piketRecords = [];

piketEntries.forEach(([dateOrKey, val]) => {
  if (!val || typeof val !== 'object') return;
  if (val.timestamp || val.waktuCheckIn) {
    piketRecords.push({
      id: dateOrKey,
      date: val.tanggal || val.date || dateOrKey.substring(0, 10),
      piketId: val.piketId || val.areaId || dateOrKey,
      waktuCheckIn: val.waktuCheckIn || null,
      timestamp: typeof val.timestamp === 'number' ? val.timestamp : null,
      raw: val,
    });
  } else {
    Object.entries(val).forEach(([subKey, subVal]) => {
      if (subVal && typeof subVal === 'object') {
        piketRecords.push({
          id: `${dateOrKey}_${subKey}`,
          date: dateOrKey,
          piketId: subKey,
          waktuCheckIn: subVal.waktuCheckIn || null,
          timestamp: typeof subVal.timestamp === 'number' ? subVal.timestamp : null,
          raw: subVal,
        });
      }
    });
  }
});

console.log(`Generating SQL for ${piketRecords.length} piket_attendance in chunks...`);
let piketChunkIndex = 1;
for (let i = 0; i < piketRecords.length; i += 350) {
  const chunk = piketRecords.slice(i, i + 350);
  let pSql = `-- Piket Attendance Chunk ${piketChunkIndex}\n`;
  chunk.forEach(p => {
    pSql += `INSERT OR REPLACE INTO piket_attendance (
      id, date, piket_id, waktu_check_in, timestamp, raw_json
    ) VALUES (
      ${escapeSql(p.id)},
      ${escapeSql(p.date)},
      ${escapeSql(p.piketId)},
      ${escapeSql(p.waktuCheckIn)},
      ${p.timestamp || 'NULL'},
      ${escapeSql(JSON.stringify(p.raw))}
    );\n`;
  });

  const pFile = path.resolve(__dirname, `insert-piket-attendance-${piketChunkIndex}.sql`);
  fs.writeFileSync(pFile, pSql, 'utf8');
  console.log(`Wrote piket chunk ${piketChunkIndex} (${chunk.length} items) to ${pFile}`);
  piketChunkIndex++;
}

console.log('Tahap 4 SQL Generation completed successfully!');
