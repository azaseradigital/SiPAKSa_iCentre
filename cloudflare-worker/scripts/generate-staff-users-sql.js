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

// ── 1. AUTHORIZED STAFF ──────────────────────────────────────────────────────
const staffEntries = Object.entries(data.authorizedStaff || {});
console.log(`Generating SQL for ${staffEntries.length} authorizedStaff...`);

let staffSql = '-- Authorized Staff Import\n';
staffEntries.forEach(([key, s]) => {
  if (!s || typeof s !== 'object') return;
  const halaqahIds = s.assignedHalaqahIds
    ? JSON.stringify(Array.isArray(s.assignedHalaqahIds) ? s.assignedHalaqahIds : Object.values(s.assignedHalaqahIds))
    : null;
  const staffName = s.name || s.nama || s.displayName || s.assignedHalaqahName || s.email || '';
  const staffEmail = (s.email || '').toLowerCase().trim();

  staffSql += `INSERT OR REPLACE INTO authorized_staff (
    id, name, email, role, position, institution, duty_location, gender,
    phone_number, niy, auth_uid, assigned_class, assigned_lembaga,
    assigned_halaqah_id, assigned_halaqah_name, assigned_halaqah_ids_json,
    assigned_dormitory, source, raw_json, created_at, updated_at
  ) VALUES (
    ${escapeSql(key)},
    ${escapeSql(staffName)},
    ${escapeSql(staffEmail)},
    ${escapeSql(s.role || null)},
    ${escapeSql(s.position || s.jabatan || null)},
    ${escapeSql(s.institution || s.lembaga || null)},
    ${escapeSql(s.dutyLocation || null)},
    ${escapeSql(s.gender || null)},
    ${escapeSql(s.phoneNumber || s.no_hp || s.whatsapp || null)},
    ${escapeSql(s.niy || null)},
    ${escapeSql(s.authUid || null)},
    ${escapeSql(s.assignedClass || null)},
    ${escapeSql(s.assignedLembaga || null)},
    ${escapeSql(s.assignedHalaqahId || null)},
    ${escapeSql(s.assignedHalaqahName || null)},
    ${escapeSql(halaqahIds)},
    ${escapeSql(s.assignedDormitory || null)},
    ${escapeSql(s.source || 'rtdb_backup')},
    ${escapeSql(JSON.stringify(s))},
    ${escapeSql(s.createdAt || new Date().toISOString())},
    ${escapeSql(s.updatedAt || new Date().toISOString())}
  );\n`;
});

const staffSqlFile = path.resolve(__dirname, 'insert-authorized-staff.sql');
fs.writeFileSync(staffSqlFile, staffSql, 'utf8');
console.log(`Wrote ${staffEntries.length} authorized_staff to ${staffSqlFile} (${fs.statSync(staffSqlFile).size} bytes)`);

// ── 2. ADMIN USERS ───────────────────────────────────────────────────────────
const adminEntries = Object.entries(data.admin_users || {});
console.log(`Generating SQL for ${adminEntries.length} admin_users...`);

let adminSql = '-- Admin Users Import\n';
adminEntries.forEach(([key, a]) => {
  if (!a || typeof a !== 'object') return;
  const positionsJson = a.positions ? JSON.stringify(a.positions) : null;
  const permsJson = a.permissions ? JSON.stringify(a.permissions) : null;
  const asramaJson = a.asramaAccess ? JSON.stringify(a.asramaAccess) : null;

  adminSql += `INSERT OR REPLACE INTO admin_users (
    id, email, name, role, position, institution, niy, phone_number,
    is_active, positions_json, permissions_json, asrama_access_json,
    raw_json, created_at, updated_at
  ) VALUES (
    ${escapeSql(key)},
    ${escapeSql((a.email || '').toLowerCase().trim())},
    ${escapeSql(a.name || a.displayName || a.email || '')},
    ${escapeSql(a.role || (Array.isArray(a.roles) ? a.roles.join(',') : null))},
    ${escapeSql(a.position || a.jabatan || null)},
    ${escapeSql(a.institution || a.lembaga || null)},
    ${escapeSql(a.niy || null)},
    ${escapeSql(a.phoneNumber || a.no_hp || null)},
    ${a.isActive === false ? 0 : 1},
    ${escapeSql(positionsJson)},
    ${escapeSql(permsJson)},
    ${escapeSql(asramaJson)},
    ${escapeSql(JSON.stringify(a))},
    ${escapeSql(a.createdAt || new Date().toISOString())},
    ${escapeSql(a.updatedAt || new Date().toISOString())}
  );\n`;
});

const adminSqlFile = path.resolve(__dirname, 'insert-admin-users.sql');
fs.writeFileSync(adminSqlFile, adminSql, 'utf8');
console.log(`Wrote ${adminEntries.length} admin_users to ${adminSqlFile} (${fs.statSync(adminSqlFile).size} bytes)`);

// ── 3. USERS (Split into batches of 500 for fast D1 upload) ─────────────────
const userEntries = Object.entries(data.users || {});
console.log(`Generating SQL for ${userEntries.length} users in chunks...`);

const BATCH_SIZE = 500;
let chunkIndex = 1;
for (let i = 0; i < userEntries.length; i += BATCH_SIZE) {
  const chunk = userEntries.slice(i, i + BATCH_SIZE);
  let userSql = `-- Users Import Chunk ${chunkIndex}\n`;
  chunk.forEach(([key, u]) => {
    if (!u || typeof u !== 'object') return;
    const santriIds = u.santriIds
      ? JSON.stringify(Array.isArray(u.santriIds) ? u.santriIds : Object.values(u.santriIds))
      : null;

    userSql += `INSERT OR REPLACE INTO users (
      uid, email, name, display_name, role, institution, position,
      phone_number, gender, santri_id, santri_ids_json, is_active,
      raw_json, created_at, updated_at
    ) VALUES (
      ${escapeSql(key)},
      ${escapeSql((u.email || '').toLowerCase().trim())},
      ${escapeSql(u.nama || u.name || null)},
      ${escapeSql(u.displayName || u.nama || u.name || null)},
      ${escapeSql(u.role || (Array.isArray(u.roles) ? u.roles.join(',') : null))},
      ${escapeSql(u.institution || u.lembaga || null)},
      ${escapeSql(u.position || u.jabatan || null)},
      ${escapeSql(u.phoneNumber || u.no_hp || null)},
      ${escapeSql(u.gender || null)},
      ${escapeSql(u.santriId || null)},
      ${escapeSql(santriIds)},
      ${u.isActive === false ? 0 : 1},
      ${escapeSql(JSON.stringify(u))},
      ${escapeSql(u.createdAt || new Date().toISOString())},
      ${escapeSql(u.updatedAt || new Date().toISOString())}
    );\n`;
  });

  const userSqlFile = path.resolve(__dirname, `insert-users-${chunkIndex}.sql`);
  fs.writeFileSync(userSqlFile, userSql, 'utf8');
  console.log(`Wrote chunk ${chunkIndex} (${chunk.length} users) to ${userSqlFile}`);
  chunkIndex++;
}

console.log('SQL Generation completed successfully!');
