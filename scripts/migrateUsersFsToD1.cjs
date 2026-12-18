/**
 * migrateUsersFsToD1.cjs
 *
 * Migrasi SATU-KALI profil akun dari Firestore `users` + `pendingUsers`
 * (proyek live sipaksa-icentre-874ee) ke D1 tabel `users` + `pending_users`.
 *
 * Penggunaan:
 *   node scripts/migrateUsersFsToD1.cjs            # generate SQL + snapshot JSON
 *   npx wrangler d1 execute sipaksa --remote --file=scripts/out/migrate_users_fs_to_d1.sql
 *   node scripts/migrateUsersFsToD1.cjs --verify   # bandingkan jumlah baris D1 vs snapshot
 *
 * Aman dijalankan ulang: INSERT OR IGNORE (PK uid), dan snapshot JSON
 * scripts/out/users_fs_snapshot.json disimpan sebagai artefak backup
 * sebelum koleksi Firestore dibekukan.
 */

const fs = require('fs');
const path = require('path');
const { listCollection } = require('./firestoreRest.cjs');

const OUT_DIR = path.join(__dirname, 'out');
const SQL_FILE = path.join(OUT_DIR, 'migrate_users_fs_to_d1.sql');
const SNAPSHOT_FILE = path.join(OUT_DIR, 'users_fs_snapshot.json');
const WORKER = process.env.SIPAKSA_API || 'https://sipaksa.azaseradigital.workers.dev';

function sqlStr(v) {
  if (v === null || v === undefined) return 'NULL';
  return `'${String(v).replace(/'/g, "''")}'`;
}

function asArray(v) {
  if (Array.isArray(v)) return v.map(String).filter(Boolean);
  if (v && typeof v === 'object') return Object.values(v).map(String).filter(Boolean);
  if (v === null || v === undefined || v === '') return [];
  return [String(v)];
}

function userColumns(d) {
  const data = d.data || {};
  const santriIds = asArray(data.santriIds).length ? asArray(data.santriIds) : asArray(data.santriId);
  return {
    uid: d.id,
    email: String(data.email ?? ''),
    name: data.name ?? data.nama ?? null,
    display_name: data.displayName ?? null,
    role: data.role ?? null,
    institution: data.institution ?? null,
    position: data.position ?? null,
    phone_number: data.phoneNumber ?? null,
    gender: data.gender ?? null,
    santri_id: data.santriId ?? santriIds[0] ?? null,
    santri_ids_json: JSON.stringify(santriIds),
    is_active: data.isActive === false ? 0 : 1,
    raw_json: JSON.stringify(data),
    created_at: data.createdAt ?? d.createTime ?? null,
    updated_at: data.updatedAt ?? d.updateTime ?? null,
  };
}

async function verify() {
  const snap = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'));
  const token = process.env.FIREBASE_ID_TOKEN || '';
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${WORKER}/api/users`, { headers });
  if (res.status === 401) {
    // tanpa token: hitung lewat wrangler di luar script ini
    console.log('ℹ️  /api/users butuh token. Verifikasi manual:');
    console.log('    npx wrangler d1 execute sipaksa --remote --command "SELECT COUNT(*) AS n FROM users"');
    console.log(`    Snapshot Firestore: users=${snap.users.length} pendingUsers=${snap.pendingUsers.length}`);
    return;
  }
  const json = await res.json();
  console.log(`D1 users       : ${json.total}`);
  console.log(`Snapshot users : ${snap.users.length}`);
  const resP = await fetch(`${WORKER}/api/pending-users`, { headers });
  if (resP.ok) {
    const jp = await resP.json();
    console.log(`D1 pending     : ${jp.total}`);
    console.log(`Snapshot pend. : ${snap.pendingUsers.length}`);
  }
}

async function main() {
  if (process.argv.includes('--verify')) return verify();

  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log('➡️  Membaca Firestore users ...');
  const users = await listCollection('users');
  console.log(`   ${users.length} doc`);
  console.log('➡️  Membaca Firestore pendingUsers ...');
  const pending = await listCollection('pendingUsers');
  console.log(`   ${pending.length} doc`);

  fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify({ exportedAt: new Date().toISOString(), users, pendingUsers: pending }, null, 0));
  console.log(`✅ Snapshot: ${SNAPSHOT_FILE}`);

  const lines = [
    '-- Migrasi satu-kali profil akun Firestore -> D1 (users + pending_users).',
    '-- Dibuat oleh scripts/migrateUsersFsToD1.cjs pada ' + new Date().toISOString(),
    '-- INSERT OR IGNORE: aman dijalankan ulang; tidak menimpa baris existing.',
  ];

  for (const d of users) {
    const c = userColumns(d);
    lines.push(
      `INSERT OR IGNORE INTO users (uid, email, name, display_name, role, institution, position, phone_number, gender, santri_id, santri_ids_json, is_active, raw_json, created_at, updated_at) VALUES (` +
      [
        sqlStr(c.uid), sqlStr(c.email), sqlStr(c.name), sqlStr(c.display_name), sqlStr(c.role),
        sqlStr(c.institution), sqlStr(c.position), sqlStr(c.phone_number), sqlStr(c.gender),
        sqlStr(c.santri_id), sqlStr(c.santri_ids_json), String(c.is_active), sqlStr(c.raw_json),
        sqlStr(c.created_at), sqlStr(c.updated_at),
      ].join(', ') + ');'
    );
  }

  for (const d of pending) {
    const data = d.data || {};
    lines.push(
      `INSERT OR IGNORE INTO pending_users (uid, email, name, role, raw_json, created_at, updated_at) VALUES (` +
      [
        sqlStr(d.id),
        sqlStr(String(data.email ?? '')),
        sqlStr(data.name ?? data.nama ?? null),
        sqlStr(data.role ?? null),
        sqlStr(JSON.stringify(data)),
        sqlStr(data.createdAt ?? d.createTime ?? null),
        sqlStr(data.updatedAt ?? d.updateTime ?? null),
      ].join(', ') + ');'
    );
  }

  fs.writeFileSync(SQL_FILE, lines.join('\n') + '\n');
  console.log(`✅ SQL: ${SQL_FILE} (${users.length} users + ${pending.length} pending)`);
  console.log('   Apply: npx wrangler d1 execute sipaksa --remote --file=' + path.relative(process.cwd(), SQL_FILE));
}

main().catch((e) => {
  console.error('❌ Gagal:', e);
  process.exit(1);
});
