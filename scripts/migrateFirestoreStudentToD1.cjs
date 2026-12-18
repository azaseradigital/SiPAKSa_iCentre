'use strict';

/**
 * migrateFirestoreStudentToD1.cjs
 * Pindahkan semua dokumen di koleksi Firestore `students` ke Cloudflare D1,
 * lalu hapus dokumen dari Firestore agar D1 menjadi satu-satunya sumber kebenaran.
 *
 * Jalankan: node scripts/migrateFirestoreStudentToD1.cjs
 */

const path = require('path');
const https = require('https');

const SA_PATH = path.join(__dirname, '../Backup/sipaksa-icentre-874ee-firebase-adminsdk-fbsvc-666af8c996.json');
const D1_BASE = 'https://sipaksa.azaseradigital.workers.dev';

const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore }        = require('firebase-admin/firestore');

const app = initializeApp({ credential: cert(require(SA_PATH)) }, 'migrate-fs-students');
const db  = getFirestore(app);

// ── Helper: fetch via native https ──────────────────────────────────────────
function fetchJson(url, options = {}, body = null) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const reqOptions = {
      hostname: urlObj.hostname,
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: options.headers || {},
    };
    const req = https.request(reqOptions, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(typeof body === 'string' ? body : JSON.stringify(body));
    req.end();
  });
}

// ── Normalize Firestore doc → D1 student payload ───────────────────────────
function normalizeStudent(fsId, data) {
  const s = { ...data };

  // Pakai Firestore doc ID sebagai student `id` jika belum ada
  if (!s.id) s.id = fsId;

  // Hapus field Firestore-specific yang tidak relevan
  delete s._ref;

  return s;
}

// ── Main ────────────────────────────────────────────────────────────────────
async function main() {
  console.log('📖 Membaca koleksi Firestore `students`...');
  const snapshot = await db.collection('students').get();

  if (snapshot.empty) {
    console.log('✅ Koleksi `students` di Firestore sudah kosong. Tidak ada yang perlu dipindahkan.');
    process.exit(0);
  }

  const docs = snapshot.docs.map(d => ({ id: d.id, data: d.data() }));
  console.log(`   Ditemukan ${docs.length} dokumen.\n`);

  let migratedCount = 0;
  let failedCount = 0;
  const failedIds = [];

  for (const doc of docs) {
    const payload = normalizeStudent(doc.id, doc.data);
    const nama = payload.nama || payload.name || '(tanpa nama)';

    // Cek apakah sudah ada di D1
    const checkRes = await fetchJson(`${D1_BASE}/api/students/${doc.id}`).catch(() => null);
    const existsInD1 = checkRes && checkRes.status === 200;

    if (existsInD1) {
      // Update (PATCH) jika sudah ada
      console.log(`   🔄 PATCH  [${doc.id}] ${nama}`);
      const res = await fetchJson(
        `${D1_BASE}/api/students/${doc.id}`,
        { method: 'PATCH', headers: { 'Content-Type': 'application/json' } },
        payload
      ).catch(e => ({ status: 0, body: e.message }));

      if (res.status >= 200 && res.status < 300) {
        migratedCount++;
      } else {
        console.error(`   ❌ Gagal PATCH [${doc.id}]: ${JSON.stringify(res.body)}`);
        failedCount++;
        failedIds.push(doc.id);
        continue;
      }
    } else {
      // Buat baru (POST) jika belum ada
      console.log(`   ➕ POST   [${doc.id}] ${nama}`);
      const res = await fetchJson(
        `${D1_BASE}/api/students`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' } },
        payload
      ).catch(e => ({ status: 0, body: e.message }));

      if (res.status >= 200 && res.status < 300) {
        migratedCount++;
      } else {
        console.error(`   ❌ Gagal POST [${doc.id}]: ${JSON.stringify(res.body)}`);
        failedCount++;
        failedIds.push(doc.id);
        continue;
      }
    }

    // Hapus dari Firestore setelah berhasil ke D1
    await db.collection('students').doc(doc.id).delete();
    console.log(`   🗑️  Dihapus dari Firestore: [${doc.id}] ${nama}`);
  }

  console.log('\n══════════════════════════════════════════════');
  console.log(`✅ Berhasil dipindahkan : ${migratedCount} dokumen`);
  if (failedCount > 0) {
    console.log(`❌ Gagal              : ${failedCount} dokumen`);
    console.log(`   IDs gagal          : ${failedIds.join(', ')}`);
  }

  // Verifikasi akhir
  const verifySnap = await db.collection('students').get();
  console.log(`\n📊 Sisa dokumen di Firestore students: ${verifySnap.size}`);
  if (verifySnap.empty) {
    console.log('🎉 Koleksi `students` di Firestore sudah BERSIH!');
  }

  process.exit(failedCount > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
