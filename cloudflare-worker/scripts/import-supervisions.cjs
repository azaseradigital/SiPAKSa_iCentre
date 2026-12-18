/**
 * Restore teacher supervision records from the Firestore export into D1.
 *
 * Usage:
 *   node scripts/import-supervisions.cjs --dry-run
 *   node scripts/import-supervisions.cjs --local
 *   node scripts/import-supervisions.cjs --remote
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

const args = new Set(process.argv.slice(2));
const target = args.has('--remote') ? 'remote' : args.has('--local') ? 'local' : null;
const dryRun = args.has('--dry-run');
const backupDir = path.resolve(__dirname, '../../firestore-export-2026-09-22T09-57-10-552Z');

function readExport(fileName) {
  const filePath = path.join(backupDir, fileName);
  if (!fs.existsSync(filePath)) throw new Error(`Backup tidak ditemukan: ${filePath}`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8')).documents || [];
}

function sql(value) {
  if (value === null || value === undefined || value === '') return 'NULL';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
}

function sanitizeBackupDocument(document) {
  const compact = {};

  if (document.__id__ !== undefined) compact.__id__ = document.__id__;
  if (document.teacher_id !== undefined) compact.teacher_id = document.teacher_id;
  if (document.teacher_name !== undefined) compact.teacher_name = document.teacher_name;
  if (document.position !== undefined) compact.position = document.position;
  if (document.subject !== undefined) compact.subject = document.subject;
  if (document.institution !== undefined) compact.institution = document.institution;
  if (document.supervision_date !== undefined) compact.supervision_date = document.supervision_date;
  if (document.period !== undefined) compact.period = document.period;
  if (document.year !== undefined) compact.year = document.year;
  if (document.status !== undefined) compact.status = document.status;
  if (document.total_score !== undefined) compact.total_score = document.total_score;
  if (document.max_score !== undefined) compact.max_score = document.max_score;
  if (document.percentage !== undefined) compact.percentage = document.percentage;
  if (document.category !== undefined) compact.category = document.category;
  if (document.score_mengajar !== undefined) compact.score_mengajar = document.score_mengajar;
  if (document.max_mengajar !== undefined) compact.max_mengajar = document.max_mengajar;
  if (document.score_pengelolaan_kelas !== undefined) compact.score_pengelolaan_kelas = document.score_pengelolaan_kelas;
  if (document.max_pengelolaan_kelas !== undefined) compact.max_pengelolaan_kelas = document.max_pengelolaan_kelas;
  if (document.score_wawancara_siswa !== undefined) compact.score_wawancara_siswa = document.score_wawancara_siswa;
  if (document.max_wawancara_siswa !== undefined) compact.max_wawancara_siswa = document.max_wawancara_siswa;
  if (document.score_luar_kelas !== undefined) compact.score_luar_kelas = document.score_luar_kelas;
  if (document.max_luar_kelas !== undefined) compact.max_luar_kelas = document.max_luar_kelas;
  if (document.strengths !== undefined) compact.strengths = document.strengths;
  if (document.weaknesses !== undefined) compact.weaknesses = document.weaknesses;
  if (document.recommendations !== undefined) compact.recommendations = document.recommendations;
  if (document.action_plan !== undefined) compact.action_plan = document.action_plan;
  if (document.general_notes !== undefined) compact.general_notes = document.general_notes;
  if (document.headmaster_name !== undefined) compact.headmaster_name = document.headmaster_name;
  if (document.mudir_name !== undefined) compact.mudir_name = document.mudir_name;
  if (document.user_id !== undefined) compact.user_id = document.user_id;
  if (document.notes !== undefined) compact.notes = document.notes;
  if (document.student_feedback !== undefined) compact.student_feedback = document.student_feedback;
  if (document.student_rating !== undefined) compact.student_rating = document.student_rating;
  if (document.parent_feedback !== undefined) compact.parent_feedback = document.parent_feedback;
  if (document.parent_phone !== undefined) compact.parent_phone = document.parent_phone;
  if (document.parent_rating !== undefined) compact.parent_rating = document.parent_rating;
  if (document.principal_feedback !== undefined) compact.principal_feedback = document.principal_feedback;
  if (document.principal_rating !== undefined) compact.principal_rating = document.principal_rating;
  if (document.sent_to_foundation !== undefined) compact.sent_to_foundation = document.sent_to_foundation;
  if (document.sent_to_foundation_at !== undefined) compact.sent_to_foundation_at = document.sent_to_foundation_at;
  if (document.sent_by !== undefined) compact.sent_by = document.sent_by;
  if (document.created_at !== undefined) compact.created_at = document.created_at;
  if (document.updated_at !== undefined) compact.updated_at = document.updated_at;

  const photoList = Array.isArray(document.documentation_photos) ? document.documentation_photos : [];
  compact.documentation_photos = photoList.slice(0, 1).map(photo => {
    if (typeof photo === 'string') return photo.length <= 2048 ? photo : null;
    if (!photo || typeof photo !== 'object') return photo;
    const photoUrl = photo.url ?? photo.downloadURL ?? photo.imageUrl ?? null;
    return {
      id: photo.id ?? photo.name ?? null,
      url: typeof photoUrl === 'string' && photoUrl.length <= 2048 ? photoUrl : null,
      name: photo.name ?? null,
      created_at: photo.created_at ?? photo.createdAt ?? null,
      updated_at: photo.updated_at ?? photo.updatedAt ?? null,
    };
  });

  if (Array.isArray(document.items)) compact.items = document.items;
  if (Array.isArray(document.student_interviews)) compact.student_interviews = document.student_interviews;

  return compact;
}

function supervisionSql(table, document) {
  const normalized = sanitizeBackupDocument(document);
  const id = normalized.__id__;
  const rawJson = JSON.stringify(normalized);
  const fields = table === 'general_supervisions'
    ? [
        id, normalized.teacher_id, normalized.teacher_name, normalized.position,
        normalized.subject, normalized.institution, normalized.supervision_date,
        normalized.period, normalized.year, normalized.status || 'draft',
        normalized.total_score, normalized.max_score, normalized.percentage,
        normalized.category, rawJson, normalized.created_at,
        normalized.updated_at || normalized.created_at
      ]
    : [
        id, normalized.user_id, normalized.teacher_id, normalized.teacher_name,
        normalized.institution, normalized.supervision_date, normalized.period,
        normalized.year, normalized.status || 'draft', normalized.total_score,
        normalized.max_score, normalized.percentage, normalized.category,
        rawJson, normalized.created_at,
        normalized.updated_at || normalized.created_at
      ];

  return `INSERT OR REPLACE INTO ${table} (${table === 'general_supervisions'
    ? 'id, teacher_id, teacher_name, position, subject, institution, supervision_date, period, year, status, total_score, max_score, percentage, category, raw_json, created_at, updated_at'
    : 'id, user_id, teacher_id, teacher_name, institution, supervision_date, period, year, status, total_score, max_score, percentage, category, raw_json, created_at, updated_at'}) VALUES (${fields.map(sql).join(', ')});`;
}

const general = readExport('general_supervisions.json');
const tahfidz = readExport('tahfidz_supervisions.json');
const statements = [
  ...general.map(document => supervisionSql('general_supervisions', document)),
  ...tahfidz.map(document => supervisionSql('tahfidz_supervisions', document)),
];

console.log(`Guru umum: ${general.length}`);
console.log(`Guru Tahfizh: ${tahfidz.length}`);
console.log(`Total: ${statements.length}`);
console.log(`Ukuran statement terbesar: ${Math.max(...statements.map(statement => Buffer.byteLength(statement, 'utf8')))} byte`);

if (dryRun) process.exit(0);
if (!target) throw new Error('Pilih target eksplisit: --local atau --remote.');

const BATCH_SIZE = 5;
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sipaksa-supervisions-'));

try {
  const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  for (let i = 0; i < statements.length; i += BATCH_SIZE) {
    const batch = statements.slice(i, i + BATCH_SIZE);
    const sqlFile = path.join(tempDir, `restore-supervisions-${String(i).padStart(4, '0')}.sql`);
    fs.writeFileSync(sqlFile, batch.join('\n'), 'utf8');
    console.log(`Menyisipkan batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(statements.length / BATCH_SIZE)} (${batch.length} statement)`);
    execSync(`${npxCommand} wrangler d1 execute sipaksa --${target} --file="${sqlFile}"`, {
      cwd: path.resolve(__dirname, '..'),
      stdio: 'inherit'
    });
  }
  console.log(`Restore supervisi ke D1 ${target} selesai.`);
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
