'use strict';

/**
 * migrate-firestore.js
 * Import users + authorizedStaff ke sipaksa-icentre-874ee
 * Jalankan: node scripts/migrate-firestore.js
 */

const path = require('path');
const fs   = require('fs');

const NEW_SA_PATH = path.join(__dirname, '../Backup/sipaksa-icentre-874ee-firebase-adminsdk-fbsvc-666af8c996.json');
const BACKUP_DIR  = path.join(__dirname, '../firestore-export-2026-09-22T09-57-10-552Z');
const BATCH_SIZE  = 400;

const COLLECTIONS = ['users', 'authorizedStaff'];

// ── Init ──────────────────────────────────────────────────────────────────────
const { initializeApp, cert, deleteApp } = require('firebase-admin/app');
const { getFirestore, Timestamp }        = require('firebase-admin/firestore');

const app = initializeApp({ credential: cert(require(NEW_SA_PATH)) }, 'migration');
const db  = getFirestore(app);

// ── Convert nilai dari format export → Firestore ──────────────────────────────
function convertValue(val) {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(convertValue);

  // Timestamp dari export
  if (val.__type__ === 'Timestamp' && val._seconds !== undefined) {
    return new Timestamp(val._seconds, val._nanoseconds || 0);
  }
  // Timestamp alternatif
  if (val._seconds !== undefined && val._nanoseconds !== undefined) {
    return new Timestamp(val._seconds, val._nanoseconds);
  }

  // Object biasa — strip field reserved
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (k.startsWith('__')) continue; // skip __id__, __path__, __type__, dll
    out[k] = convertValue(v);
  }
  return out;
}

// ── Import satu collection ────────────────────────────────────────────────────
async function importCollection(collectionName) {
  const filePath = path.join(BACKUP_DIR, `${collectionName}.json`);
  const raw      = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const docs     = raw.documents || [];

  console.log(`\n📂 ${collectionName}: ${docs.length} dokumen`);

  let success = 0;
  let failed  = 0;

  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const batchDocs = docs.slice(i, i + BATCH_SIZE);
    const batch     = db.batch();

    for (const doc of batchDocs) {
      const id   = doc.__id__;
      if (!id) continue;
      const data = convertValue(doc); // __id__ dan __path__ sudah di-strip di convertValue
      const ref  = db.collection(collectionName).doc(id);
      batch.set(ref, data);
    }

    try {
      await batch.commit();
      success += batchDocs.length;
      process.stdout.write(`\r   ${success}/${docs.length} berhasil...`);
    } catch (err) {
      console.error(`\n   ❌ Batch error [${i}]: ${err.message}`);
      failed += batchDocs.length;
    }
  }

  console.log(`\r   ✅ ${success} berhasil, ${failed} gagal        `);
  return { success, failed };
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('='.repeat(60));
  console.log('  Migrasi Firestore → sipaksa-icentre-874ee');
  console.log('  Collections: users, authorizedStaff');
  console.log('='.repeat(60));

  let totalSuccess = 0;
  let totalFailed  = 0;

  for (const col of COLLECTIONS) {
    const { success, failed } = await importCollection(col);
    totalSuccess += success;
    totalFailed  += failed;
  }

  console.log('\n' + '='.repeat(60));
  console.log(`  ✅ Total berhasil : ${totalSuccess} dokumen`);
  console.log(`  ❌ Total gagal    : ${totalFailed} dokumen`);
  console.log('='.repeat(60));

  await deleteApp(app);
  process.exit(totalFailed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('❌ Fatal:', err.message);
  process.exit(1);
});
