/**
 * sync-students-from-export.js
 * Sync data santri dari Firebase JSON export → Cloudflare D1
 *
 * Ada 2 cara pakai:
 *
 * CARA 1 — Dari file JSON export Firebase:
 *   node scripts/sync-students-from-export.js --file=../../Backup/firebase-export.json
 *
 * CARA 2 — Langsung dari Firebase RTDB via REST (butuh auth token):
 *   node scripts/sync-students-from-export.js --firebase --token=YOUR_ID_TOKEN
 *
 * CARA 3 — Dari students_debug.json yang sudah ada di project:
 *   node scripts/sync-students-from-export.js --file=../../students_debug.json
 *
 * Setelah sync, verifikasi dengan:
 *   curl https://sipaksa.azaseradigital.workers.dev/api/students?status=all&limit=5
 */

const https = require('https');
const http  = require('http');
const fs    = require('fs');
const path  = require('path');

// ─── Config ───────────────────────────────────────────────────────────────────

const API_URL        = process.env.SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
const FIREBASE_DB    = process.env.FIREBASE_DB_URL  || 'https://icentre-attauhid-default-rtdb.firebaseio.com';
const BATCH_SIZE     = 100; // Kecilkan batch agar tidak timeout di D1
const DRY_RUN        = process.argv.includes('--dry-run');

// Parse args
const args = {};
process.argv.slice(2).forEach(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  args[k] = v || true;
});

const FILE_PATH  = args.file;
const USE_FIREBASE = args.firebase === true || args.firebase === 'true';
const AUTH_TOKEN = args.token || process.env.FIREBASE_AUTH_TOKEN;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function httpFetch(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const lib    = urlObj.protocol === 'https:' ? https : http;
    const opts   = {
      hostname: urlObj.hostname,
      port:     urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path:     urlObj.pathname + urlObj.search,
      method:   options.method || 'GET',
      headers:  { 'Content-Type': 'application/json', ...(options.headers || {}) },
    };

    const req = lib.request(opts, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (options.body) req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    req.end();
  });
}

function formatInst(v) {
  const s = String(v || '').trim().toUpperCase();
  if (s === 'SMP') return 'SMPITA';
  if (s === 'SMA') return 'SMAITA';
  return s;
}

function normalizeStudent(id, val) {
  if (!val || typeof val !== 'object') return null;
  const kelas   = String(val.kelas || '').trim().toUpperCase().replace(/^KELAS\s+/i, '').trim();
  const tingkat = formatInst(val.lembaga || val.tingkat || val.institution || '');
  return {
    id,
    nama:         (val.nama || val.Nama || '').trim(),
    nis:          val.nis  || val.NIS  || null,
    nisn:         val.nisn || val.NISN || null,
    nik:          val.nik  || val.NIK  || null,
    jenisKelamin: val.jenisKelamin || val.JK || val.jk || null,
    kelas,
    tingkat,
    angkatan:     val.angkatan || null,
    namaHalaqah:  val.namaHalaqah  || null,
    guruHalaqah:  val.guruHalaqah  || null,
    totalHafalan: val.totalHafalan != null ? Number(val.totalHafalan) : null,
    targetJuz:    val.targetJuz    != null ? Number(val.targetJuz)    : null,
    dormitory:    val.dormitory || 'Non Asrama',
    points:       val.points != null ? Number(val.points) : 0,
    tempatLahir:  val.tempatLahir  || null,
    tanggalLahir: val.tanggalLahir || null,
    alamat:       val.alamat       || null,
    namaAyah:     val.namaAyah     || null,
    namaIbu:      val.namaIbu      || null,
    hpOrtu:       val.hpOrtu       || null,
    nfcUid:       val.nfcUid || val.nfc_uid || val.nfcID || val.cardUid || null,
    status:       val.status || 'Aktif',
    createdAt:    val.createdAt  || null,
    updatedAt:    val.updatedAt  || new Date().toISOString(),
  };
}

async function loadStudentsFromFile(filePath) {
  const abs = path.resolve(filePath);
  console.log(`📂 Membaca file: ${abs}`);
  if (!fs.existsSync(abs)) throw new Error(`File tidak ditemukan: ${abs}`);

  const raw  = JSON.parse(fs.readFileSync(abs, 'utf8'));
  // Support berbagai format export:
  //   { students: { id: {...} } }  — full export
  //   { id: {...} }                — students node langsung
  //   [ {...} ]                    — array (dari tools export tertentu)
  let studentsNode = raw;
  if (raw.students && typeof raw.students === 'object') studentsNode = raw.students;
  else if (Array.isArray(raw)) {
    return raw.map(s => normalizeStudent(s.id || s._id, s)).filter(Boolean);
  }

  return Object.entries(studentsNode)
    .map(([id, val]) => normalizeStudent(id, val))
    .filter(Boolean);
}

async function loadStudentsFromFirebase() {
  if (!AUTH_TOKEN) {
    throw new Error('--token= atau FIREBASE_AUTH_TOKEN diperlukan untuk fetch dari Firebase');
  }
  console.log(`📡 Fetch dari Firebase RTDB: ${FIREBASE_DB}/students.json`);
  const resp = await httpFetch(`${FIREBASE_DB}/students.json?auth=${AUTH_TOKEN}`);
  if (resp.status !== 200) throw new Error(`Firebase error ${resp.status}: ${JSON.stringify(resp.body).slice(0, 200)}`);
  return Object.entries(resp.body)
    .map(([id, val]) => normalizeStudent(id, val))
    .filter(Boolean);
}

async function sendBatch(students, token) {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const resp = await httpFetch(`${API_URL}/api/students/bulk`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ students }),
  });

  if (resp.status === 200 && resp.body?.ok) {
    return { inserted: resp.body.data.inserted, skipped: resp.body.data.skipped, ok: true };
  }
  return { inserted: 0, skipped: 0, ok: false, error: JSON.stringify(resp.body).slice(0, 200) };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🔄 SiPAKSa — Students Sync to D1');
  console.log(`📌 API: ${API_URL}`);
  if (DRY_RUN) console.log('⚠️  DRY RUN — tidak ada data yang dikirim\n');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // 1. Load students
  let students;
  if (FILE_PATH) {
    students = await loadStudentsFromFile(FILE_PATH);
  } else if (USE_FIREBASE) {
    students = await loadStudentsFromFirebase();
  } else {
    // Auto-detect: cari students_debug.json di project root
    const debugFile = path.resolve(__dirname, '../../students_debug.json');
    if (fs.existsSync(debugFile)) {
      console.log('🔍 Auto-detected students_debug.json di project root');
      students = await loadStudentsFromFile(debugFile);
    } else {
      console.error('❌ Tidak ada sumber data!');
      console.error('   Gunakan salah satu:');
      console.error('   --file=path/to/export.json');
      console.error('   --firebase --token=YOUR_ID_TOKEN');
      process.exit(1);
    }
  }

  // Filter yang valid
  const valid = students.filter(s => s.id && s.nama);
  const invalid = students.length - valid.length;
  console.log(`✅ ${valid.length} santri valid ditemukan`);
  if (invalid > 0) console.log(`⚠️  ${invalid} record dilewati (tidak ada id/nama)\n`);

  if (DRY_RUN) {
    console.log('📊 Preview 3 record pertama:');
    valid.slice(0, 3).forEach((s, i) => console.log(`  [${i+1}] ${s.id} — ${s.nama} (${s.tingkat} ${s.kelas})`));
    return;
  }

  // 2. Kirim ke D1 dalam batch
  const batches = Math.ceil(valid.length / BATCH_SIZE);
  let totalInserted = 0;
  let totalSkipped  = 0;
  let totalFailed   = 0;

  console.log(`📤 Mengirim ${batches} batch (@${BATCH_SIZE} per batch)...\n`);

  for (let i = 0; i < batches; i++) {
    const batch = valid.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE);
    process.stdout.write(`  Batch ${String(i+1).padStart(3)}/${batches} (${batch.length} santri)... `);

    const result = await sendBatch(batch, AUTH_TOKEN);

    if (result.ok) {
      totalInserted += result.inserted;
      totalSkipped  += result.skipped;
      console.log(`✅ +${result.inserted} | skip=${result.skipped}`);
    } else {
      totalFailed += batch.length;
      console.log(`❌ Error: ${result.error}`);
    }

    // Delay kecil antar batch agar tidak overwhelm D1
    if (i < batches - 1) await new Promise(r => setTimeout(r, 300));
  }

  // 3. Summary
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 HASIL SYNC:');
  console.log(`   ✅ Inserted : ${totalInserted}`);
  console.log(`   ⏭️  Skipped  : ${totalSkipped} (sudah ada)`);
  console.log(`   ❌ Failed   : ${totalFailed}`);
  console.log(`   📦 Total    : ${valid.length}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // 4. Verifikasi
  try {
    const v = await httpFetch(`${API_URL}/api/students?status=all&limit=1`);
    if (v.body.ok) {
      console.log(`🔍 Verifikasi D1: endpoint /api/students?status=all → ok ✅`);
    }
  } catch {}

  if (totalFailed > 0) {
    console.log('⚠️  Ada batch yang gagal. Coba jalankan ulang script ini.');
    process.exit(1);
  }

  console.log('🎉 Sync selesai!\n');
  console.log('Langkah selanjutnya:');
  console.log('  1. Test: curl "https://sipaksa.azaseradigital.workers.dev/api/students?status=all"');
  console.log('  2. Integrasikan studentsApi ke komponen React (ganti Firebase get)');
}

main().catch(err => {
  console.error('\n❌ Fatal error:', err.message);
  process.exit(1);
});
