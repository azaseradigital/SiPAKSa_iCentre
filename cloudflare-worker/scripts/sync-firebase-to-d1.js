/**
 * sync-firebase-to-d1.js
 * Script migrasi data dari Firebase RTDB → Cloudflare D1
 *
 * Jalankan:
 *   node scripts/sync-firebase-to-d1.js
 *
 * Prasyarat:
 *   - FIREBASE_SERVICE_ACCOUNT_KEY env var (atau isi FIREBASE_CREDENTIALS_PATH)
 *   - SIPAKSA_API_URL env var (default: https://sipaksa.azaseradigital.workers.dev)
 *   - SIPAKSA_API_SECRET env var (untuk bypass auth di endpoint bulk)
 *
 * Script ini:
 *   1. Membaca semua students dari Firebase RTDB
 *   2. Mengirim ke D1 via bulk API (500 per batch)
 *   3. Log progress dan error
 */

const https = require('https');
const fs = require('fs');

const API_URL = process.env.SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
const FIREBASE_DB_URL = process.env.FIREBASE_DB_URL || 'https://icentre-attauhid-default-rtdb.firebaseio.com';
const FIREBASE_AUTH_TOKEN = process.env.FIREBASE_AUTH_TOKEN; // Firebase ID token dari user admin
const BATCH_SIZE = 500;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fetchJson(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const reqOptions = {
      hostname: urlObj.hostname,
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    };

    const req = https.request(reqOptions, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });

    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

// ─── Normalize student dari Firebase → format D1 ─────────────────────────────

function normalizeStudent(id, val) {
  const formatInst = (v) => {
    const s = String(v || '').trim().toUpperCase();
    if (s === 'SMP') return 'SMPITA';
    if (s === 'SMA') return 'SMAITA';
    return s;
  };

  const kelas = String(val.kelas || '').trim().toUpperCase().replace(/^KELAS\s+/i, '').trim();
  const tingkat = formatInst(val.lembaga || val.tingkat || val.institution || '');

  return {
    id,
    nama: val.nama || val.Nama || '',
    nis: val.nis || val.NIS || null,
    nisn: val.nisn || val.NISN || null,
    nik: val.nik || val.NIK || null,
    jenisKelamin: val.jenisKelamin || val.JK || val.jk || null,
    kelas,
    tingkat,
    angkatan: val.angkatan || null,
    namaHalaqah: val.namaHalaqah || null,
    guruHalaqah: val.guruHalaqah || null,
    totalHafalan: val.totalHafalan != null ? Number(val.totalHafalan) : null,
    targetJuz: val.targetJuz != null ? Number(val.targetJuz) : null,
    dormitory: val.dormitory || 'Non Asrama',
    points: val.points != null ? Number(val.points) : 0,
    tempatLahir: val.tempatLahir || null,
    tanggalLahir: val.tanggalLahir || null,
    alamat: val.alamat || null,
    namaAyah: val.namaAyah || null,
    namaIbu: val.namaIbu || null,
    hpOrtu: val.hpOrtu || null,
    nfcUid: val.nfcUid || val.nfc_uid || val.nfcID || val.cardUid || null,
    status: val.status || 'Aktif',
    createdAt: val.createdAt || null,
    updatedAt: val.updatedAt || new Date().toISOString(),
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🔄 SiPAKSa — Firebase → D1 Sync Script');
  console.log(`📡 API: ${API_URL}`);
  console.log(`🔥 Firebase: ${FIREBASE_DB_URL}\n`);

  if (!FIREBASE_AUTH_TOKEN) {
    console.error('❌ FIREBASE_AUTH_TOKEN tidak diset!');
    console.error('   Cara dapat token: buka browser, login di app, buka DevTools → Console, ketik:');
    console.error('   firebase.auth().currentUser.getIdToken().then(t => console.log(t))');
    process.exit(1);
  }

  // 1. Fetch dari Firebase RTDB
  console.log('📥 Mengambil data dari Firebase RTDB...');
  const fbResp = await fetchJson(
    `${FIREBASE_DB_URL}/students.json?auth=${FIREBASE_AUTH_TOKEN}`,
  );

  if (fbResp.status !== 200 || typeof fbResp.body !== 'object') {
    console.error('❌ Gagal fetch Firebase:', fbResp.status, JSON.stringify(fbResp.body).slice(0, 200));
    process.exit(1);
  }

  const rawStudents = fbResp.body;
  const allStudents = Object.entries(rawStudents)
    .filter(([, val]) => val && typeof val === 'object')
    .map(([id, val]) => normalizeStudent(id, val));

  console.log(`✅ ${allStudents.length} santri ditemukan di Firebase\n`);

  // 2. Kirim ke D1 via bulk API
  let totalInserted = 0;
  let totalSkipped = 0;
  const batches = Math.ceil(allStudents.length / BATCH_SIZE);

  for (let i = 0; i < batches; i++) {
    const batch = allStudents.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
    process.stdout.write(`📤 Batch ${i + 1}/${batches} (${batch.length} santri)... `);

    const resp = await fetchJson(`${API_URL}/api/students/bulk`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${FIREBASE_AUTH_TOKEN}` },
      body: JSON.stringify({ students: batch }),
    });

    if (resp.status === 200 && resp.body.ok) {
      totalInserted += resp.body.data.inserted;
      totalSkipped += resp.body.data.skipped;
      console.log(`✅ inserted=${resp.body.data.inserted} skipped=${resp.body.data.skipped}`);
    } else {
      console.log(`❌ Error: ${JSON.stringify(resp.body).slice(0, 150)}`);
    }
  }

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`✅ SYNC SELESAI`);
  console.log(`   Total inserted : ${totalInserted}`);
  console.log(`   Total skipped  : ${totalSkipped} (sudah ada / duplikat)`);
  console.log(`   Total firebase : ${allStudents.length}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // 3. Verifikasi
  console.log('🔍 Verifikasi jumlah di D1...');
  const verifyResp = await fetchJson(`${API_URL}/api/students?status=all&limit=1`);
  if (verifyResp.body.ok) {
    console.log(`   D1 students (sample count): ${verifyResp.body.meta.count} (dari limit=1)`);
  }

  console.log('\n🎉 Done! Data santri sudah ada di Cloudflare D1.');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
