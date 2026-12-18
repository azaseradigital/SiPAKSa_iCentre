'use strict';

/**
 * check-internal-memos.js
 * Cek jumlah data collection internal_memos (Firestore sipaksa-icentre-874ee)
 * Jalankan: node scripts/check-internal-memos.js
 */

const path = require('path');

const SA_PATH = path.join(__dirname, '../Backup/sipaksa-icentre-874ee-firebase-adminsdk-fbsvc-666af8c996.json');

const { initializeApp, cert, deleteApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

async function main() {
  const app = initializeApp({ credential: cert(require(SA_PATH)) }, 'check-memos');
  const db = getFirestore(app);

  const snap = await db.collection('internal_memos').orderBy('date', 'desc').get();
  console.log(`internal_memos: ${snap.size} dokumen`);
  snap.forEach(doc => {
    const d = doc.data();
    console.log(`  - ${doc.id} | ${d.memo_number || '-'} | ${d.subject || '-'} | ${d.date || '-'}`);
  });

  await deleteApp(app);
}

main().catch(err => {
  console.error('❌ Fatal:', err.message);
  process.exit(1);
});
