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

// ── 1. CLASSROOMS ───────────────────────────────────────────────────────────
const classEntries = Object.entries(data.classrooms || {});
console.log(`Generating SQL for ${classEntries.length} classrooms...`);

let classSql = '-- Classrooms Import\n';
classEntries.forEach(([key, c]) => {
  if (!c || typeof c !== 'object') return;
  classSql += `INSERT OR REPLACE INTO classrooms (
    id, name, level, institution_id, academic_year_id, capacity,
    teacher_id, teacher_name, is_deleted, raw_json, created_at
  ) VALUES (
    ${escapeSql(key)},
    ${escapeSql(c.name || '')},
    ${escapeSql(c.level || null)},
    ${escapeSql(c.institutionId || null)},
    ${escapeSql(c.academicYearId || null)},
    ${typeof c.capacity === 'number' ? c.capacity : 30},
    ${escapeSql(c.teacherId || null)},
    ${escapeSql(c.teacherName || null)},
    ${c.isDeleted ? 1 : 0},
    ${escapeSql(JSON.stringify(c))},
    ${escapeSql(c.createdAt || new Date().toISOString())}
  );\n`;
});

const classSqlFile = path.resolve(__dirname, 'insert-classrooms.sql');
fs.writeFileSync(classSqlFile, classSql, 'utf8');
console.log(`Wrote ${classEntries.length} classrooms to ${classSqlFile}`);

// ── 2. CLASSROOM MEMBERS ───────────────────────────────────────────────────
const memberEntries = Object.entries(data.classroom_members || {});
console.log(`Generating SQL for ${memberEntries.length} classroom_members in chunks...`);

const BATCH_SIZE = 600;
let chunkIndex = 1;
for (let i = 0; i < memberEntries.length; i += BATCH_SIZE) {
  const chunk = memberEntries.slice(i, i + BATCH_SIZE);
  let memberSql = `-- Classroom Members Chunk ${chunkIndex}\n`;
  chunk.forEach(([key, m]) => {
    if (!m || typeof m !== 'object') return;
    memberSql += `INSERT OR REPLACE INTO classroom_members (
      id, classroom_id, student_id, student_name, academic_year_id,
      mutation_status, joined_at, exited_at, raw_json
    ) VALUES (
      ${escapeSql(key)},
      ${escapeSql(m.classroomId || '')},
      ${escapeSql(m.studentId || '')},
      ${escapeSql(m.studentName || null)},
      ${escapeSql(m.academicYearId || null)},
      ${escapeSql(m.mutationStatus || null)},
      ${escapeSql(m.joinedAt || null)},
      ${escapeSql(m.exitedAt || null)},
      ${escapeSql(JSON.stringify(m))}
    );\n`;
  });

  const memberSqlFile = path.resolve(__dirname, `insert-classroom-members-${chunkIndex}.sql`);
  fs.writeFileSync(memberSqlFile, memberSql, 'utf8');
  console.log(`Wrote chunk ${chunkIndex} (${chunk.length} members) to ${memberSqlFile}`);
  chunkIndex++;
}

// ── 3. HALAQAH GROUPS ───────────────────────────────────────────────────────
const halaqahEntries = Object.entries(data.halaqah_groups || {});
console.log(`Generating SQL for ${halaqahEntries.length} halaqah_groups...`);

let halaqahSql = '-- Halaqah Groups Import\n';
halaqahEntries.forEach(([key, h]) => {
  if (!h || typeof h !== 'object') return;
  const name = h.name || h.code || key || '';
  const code = h.code || key || null;
  const guru = h.guruHalaqah || h.teacher || null;
  const teacher = h.teacher || h.guruHalaqah || null;

  let lembaga = h.lembaga || null;
  if (!lembaga) {
    if (key.startsWith('SM ') || key.startsWith('SM_') || key.startsWith('SMP')) lembaga = 'SMPITA';
    else if (key.startsWith('SD ') || key.startsWith('SD_') || key.startsWith('SDI')) lembaga = 'SDITA';
    else if (key.startsWith('SMA ') || key.startsWith('SMA_') || key.startsWith('SMAI')) lembaga = 'SMAITA';
    else if (key.startsWith('MT ') || key.startsWith('MT_') || key.startsWith('MTA')) lembaga = 'MTA';
  }

  halaqahSql += `INSERT OR REPLACE INTO halaqah_groups (
    id, name, code, lembaga, guru_halaqah, teacher, raw_json, created_at, updated_at
  ) VALUES (
    ${escapeSql(key)},
    ${escapeSql(name)},
    ${escapeSql(code)},
    ${escapeSql(lembaga)},
    ${escapeSql(guru)},
    ${escapeSql(teacher)},
    ${escapeSql(JSON.stringify(h))},
    ${escapeSql(h.createdAt || new Date().toISOString())},
    ${escapeSql(h.updatedAt || new Date().toISOString())}
  );\n`;
});

const halaqahSqlFile = path.resolve(__dirname, 'insert-halaqah-groups.sql');
fs.writeFileSync(halaqahSqlFile, halaqahSql, 'utf8');
console.log(`Wrote ${halaqahEntries.length} halaqah_groups to ${halaqahSqlFile}`);

console.log('Tahap 2 SQL Generation completed successfully!');
