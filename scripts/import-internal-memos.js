'use strict';

/**
 * import-internal-memos.js
 * Restore collection internal_memos (Memo Internal) ke Firestore sipaksa-icentre-874ee
 * dari file backup firebase-backup-icentre/firestore_all_2026-10-03.json
 *
 * Jalankan: node scripts/import-internal-memos.js
 */

const path = require('path');
const fs   = require('fs');

const SA_PATH      = path.join(__dirname, '../Backup/sipaksa-icentre-874ee-firebase-adminsdk-fbsvc-666af8c996.json');
const BACKUP_FILE   = path.join(__dirname, '../firebase-backup-icentre/firestore_all_2026-10-03.json');
const COLLECTION    = 'internal_memos';
const BATCH_SIZE    = 400;

// ── Init ──────────────────────────────────────────────────────────────────────
const { initializeApp, cert, deleteApp } = require('firebase-admin/app');
const { getFirestore, Timestamp }        = require('firebase-admin/firestore');

const app = initializeApp({ credential: cert(require(SA_PATH)) }, 'import-memos');
const db  = getFirestore(app);

// ── Convert nilai dari format backup → Firestore ──────────────────────────────
function convertValue(val) {
  if (val === null || val === undefined) return null;
  if (typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(convertValue);

  if (val.__type__ === 'Timestamp' && val._seconds !== undefined) {
    return new Timestamp(val._seconds, val._nanoseconds || 0);
  }
  if (val._seconds !== undefined && val._nanoseconds !== undefined) {
    return new Timestamp(val._seconds, val._nanoseconds);
  }

  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (k.startsWith('__')) continue; // skip __id__, __path__, __type__, dll
    out[k] = convertValue(v);
  }
  return out;
}

async function main() {
  console.log('='.repeat(60));
  console.log('  Restore Memo Internal → Firestore sipaksa-icentre-874ee');
  console.log(`  Sumber: ${path.basename(BACKUP_FILE)}`);
  console.log('='.repeat(60));

  const backup = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf8'));
  const docs = backup.collections?.[COLLECTION]?.docs || [];
  if (!docs.length) {
    console.log('❌ Tidak ada dokumen internal_memos di file backup.');
    await deleteApp(app);
    process.exit(1);
  }
  console.log(`\n📂 ${COLLECTION}: ${docs.length} dokumen di backup`);

  // Jika sudah ada data, jangan timpa (import hanya untuk data kosong)
  const existing = await db.collection(COLLECTION).limit(1).get();
  if (!existing.empty) {
    console.log('⚠️  Collection sudah berisi data. Import dibatalkan agar tidak menimpa.');
    await deleteApp(app);
    process.exit(1);
  }

  let success = 0;
  let failed  = 0;

  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const batchDocs = docs.slice(i, i + BATCH_SIZE);
    const batch     = db.batch();

    for (const doc of batchDocs) {
      const id = doc.id;
      if (!id) continue;
      const data = convertValue(doc.data);
      const ref  = db.collection(COLLECTION).doc(id);
      batch.set(ref, data);
    }

    try {
      await batch.commit();
      success += batchDocs.length;
    } catch (err) {
      console.error(`\n   ❌ Batch error [${i}]: ${err.message}`);
      failed += batchDocs.length;
    }
  }

  console.log(`\n   ✅ ${success} berhasil, ${failed} gagal`);

  // Verifikasi
  const verify = await db.collection(COLLECTION).count().get();
  console.log(`\n🔎 Verifikasi: ${verify.data().count} dokumen di Firestore`);

  await deleteApp(app);
  console.log('='.repeat(60));
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('❌ Fatal:', err.message);
  process.exit(1);
});
