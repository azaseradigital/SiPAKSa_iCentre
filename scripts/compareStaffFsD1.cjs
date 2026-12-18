/**
 * compareStaffFsD1.cjs
 *
 * Membandingkan whitelist staf di Firestore `authorizedStaff` dengan
 * D1 `authorized_staff` (via GET /api/staff?status=all), lalu opsional
 * membuat file SQL untuk menambal baris yang hilang di D1.
 *
 * Penggunaan:
 *   node scripts/compareStaffFsD1.cjs            # hanya laporan selisih
 *   node scripts/compareStaffFsD1.cjs --sql      # + tulis scripts/out/patch_missing_staff_fs_to_d1.sql
 *
 * Catatan:
 * - Baca Firestore lewat REST (rules live: authorizedStaff read publik),
 *   tanpa service account — lihat scripts/firestoreRest.cjs.
 * - Baris tambalan memakai id 'fs_<docId>' agar tidak bertabrakan dengan PK
 *   existing, dan INSERT OR IGNORE agar aman dijalankan ulang.
 * - Setelah file SQL dibuat, apply manual:
 *   npx wrangler d1 execute sipaksa --remote --file=scripts/out/patch_missing_staff_fs_to_d1.sql
 */

const fs = require('fs');
const path = require('path');
const { listCollection } = require('./firestoreRest.cjs');

const WORKER = process.env.SIPAKSA_API || 'https://sipaksa.azaseradigital.workers.dev';
const OUT_DIR = path.join(__dirname, 'out');

function sqlStr(v) {
  if (v === null || v === undefined) return 'NULL';
  return `'${String(v).replace(/'/g, "''")}'`;
}

async function main() {
  const wantSql = process.argv.includes('--sql');

  // 1. Firestore authorizedStaff (semua doc, apa pun statusnya)
  const fsDocs = await listCollection('authorizedStaff');
  const fsRows = fsDocs.map((d) => {
    const data = d.data || {};
    return {
      docId: d.id,
      email: String(data.email || '').trim().toLowerCase(),
      name: data.name || data.displayName || null,
      role: data.role || null,
      position: data.position || null,
      institution: data.institution || null,
      status: data.status || null,
      authUid: data.uid || data.authUid || data.auth_uid || null,
      // name di D1 NOT NULL: doc FS tanpa nama di-fallback ke local-part email
      raw: data,
    };
  }).filter((r) => r.email).map((r) => ({ ...r, name: r.name || r.email.split('@')[0] }));

  // 2. D1 authorized_staff (status=all supaya baris nonaktif ikut dibanding)
  const res = await fetch(`${WORKER}/api/staff?status=all`);
  if (!res.ok) {
    console.error(`❌ GET /api/staff?status=all gagal: HTTP ${res.status}`);
    process.exit(1);
  }
  const json = await res.json();
  const d1Rows = (json.data || []).map((r) => ({
    id: r.id,
    email: String(r.email || '').trim().toLowerCase(),
    name: r.name,
    role: r.role,
    position: r.position,
    institution: r.institution,
    status: r.status || null,
  }));

  const d1ByEmail = new Map(d1Rows.map((r) => [r.email, r]));
  const fsByEmail = new Map(fsRows.map((r) => [r.email, r]));

  const missingInD1 = fsRows.filter((r) => !d1ByEmail.has(r.email));
  const extraInD1 = d1Rows.filter((r) => !fsByEmail.has(r.email));
  const nonaktifInD1AktifFs = fsRows.filter((r) => {
    const d = d1ByEmail.get(r.email);
    return d && String(d.status || '').toLowerCase() === 'nonaktif' &&
      String(r.status || '').toLowerCase() !== 'nonaktif';
  });

  console.log('\n================ PERBANDINGAN WHITELIST STAF ================');
  console.log(`Firestore authorizedStaff : ${fsRows.length} doc (email unik: ${fsByEmail.size})`);
  console.log(`D1 authorized_staff       : ${d1Rows.length} baris (email unik: ${d1ByEmail.size})`);
  console.log(`Ada di FS, TIDAK di D1    : ${missingInD1.length}  <-- ini yang harus ditambal`);
  console.log(`Ada di D1, tidak di FS    : ${extraInD1.length}  (wajar: staf Kelola Staf/sync Hijrah)`);
  console.log(`Nonaktif di D1 tapi aktif di FS : ${nonaktifInD1AktifFs.length}  (cek manual, tidak ditambal)`);

  if (missingInD1.length) {
    console.log('\n--- Rincian yang hilang di D1 ---');
    missingInD1.forEach((r) => {
      console.log(`  * ${r.email} | ${r.name || '-'} | ${r.role || '-'} | ${r.institution || '-'} | status FS: ${r.status || '-'}`);
    });
  }
  if (nonaktifInD1AktifFs.length) {
    console.log('\n--- Konflik status (D1 nonaktif, FS aktif) ---');
    nonaktifInD1AktifFs.forEach((r) => console.log(`  ! ${r.email}`));
  }

  if (wantSql) {
    if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
    const now = new Date().toISOString();
    const lines = [
      '-- Patch whitelist staf: doc Firestore authorizedStaff yang belum ada di D1.',
      '-- Dibuat oleh scripts/compareStaffFsD1.cjs pada ' + now,
      '-- INSERT OR IGNORE + id berprefix fs_ agar idempoten dan bebas tabrakan PK.',
      '-- (tanpa BEGIN/COMMIT: wrangler d1 execute menolak transaksi eksplisit)',
    ];
    for (const r of missingInD1) {
      lines.push(
        `INSERT OR IGNORE INTO authorized_staff (id, name, email, role, position, institution, auth_uid, status, source, raw_json, created_at, updated_at) VALUES (` +
        [
          sqlStr('fs_' + r.docId),
          sqlStr(r.name),
          sqlStr(r.email),
          sqlStr(r.role),
          sqlStr(r.position),
          sqlStr(r.institution),
          sqlStr(r.authUid),
          sqlStr(r.status),
          sqlStr('firestore_authorizedStaff_sync'),
          sqlStr(JSON.stringify(r.raw)),
          sqlStr(now),
          sqlStr(now),
        ].join(', ') + ');'
      );
    }
    const file = path.join(OUT_DIR, 'patch_missing_staff_fs_to_d1.sql');
    fs.writeFileSync(file, lines.join('\n') + '\n');
    console.log(`\n✅ SQL ditulis: ${file} (${missingInD1.length} baris)`);
    console.log('   Apply dengan: npx wrangler d1 execute sipaksa --remote --file=' + path.relative(process.cwd(), file));
  }

  console.log('=============================================================\n');
}

main().catch((e) => {
  console.error('❌ Gagal:', e);
  process.exit(1);
});
