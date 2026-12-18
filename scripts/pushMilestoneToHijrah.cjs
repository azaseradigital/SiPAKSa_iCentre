/**
 * Script Khusus PUSH Milestone Hasil Tes SPMB dari Supabase ke Hijrah API
 * 
 * Penggunaan:
 * npm run push:hijrah
 * atau: node scripts/pushMilestoneToHijrah.cjs
 */

const https = require('https');

const HIJRAH_TOKEN = 'hat_live_b775ca3e08bb9629dc486ec29632e528b418fb9bc47627c9168f312e7ee9969e';
const HIJRAH_HOST = 'app.hijrah-attauhid.or.id';

const SUPABASE_HOST = 'eknvmtigbjzjwclfcwlh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVrbnZtdGlnYmp6andjbGZjd2xoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc1NzU1NzgsImV4cCI6MjA4MzE1MTU3OH0.kj3sAMIHa8IC3LCGIKIe9l2rQzC224Zef11DmstQzFc';

function parseLembagaFilterArg(argv) {
  const rawArg = argv.find(arg => arg.startsWith('--lembaga='));
  if (rawArg) {
    return rawArg.split('=').slice(1).join('=');
  }

  const argIndex = argv.findIndex(arg => arg === '--lembaga');
  if (argIndex >= 0 && argv[argIndex + 1]) {
    return argv[argIndex + 1];
  }

  return process.env.HIJRAH_FILTER_LEMBAGA || '';
}

function normalizeLembagaFilter(rawValue) {
  const allowed = new Set(['SDITA', 'SMPITA', 'SMAITA', 'MTA']);
  const values = String(rawValue || '')
    .split(',')
    .map(v => v.trim().toUpperCase())
    .filter(Boolean);

  const invalid = values.filter(v => !allowed.has(v));
  if (invalid.length > 0) {
    throw new Error(`Filter lembaga tidak valid: ${invalid.join(', ')}. Gunakan hanya SDITA, SMPITA, SMAITA, atau MTA.`);
  }

  return new Set(values);
}

const TARGET_LEMBAGA_FILTER = normalizeLembagaFilter(parseLembagaFilterArg(process.argv.slice(2)));

function isTargetLembaga(lembagaCode) {
  return TARGET_LEMBAGA_FILTER.size === 0 || TARGET_LEMBAGA_FILTER.has(String(lembagaCode || '').toUpperCase());
}

function httpsRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ statusCode: res.statusCode, headers: res.headers, body: parsed, raw: data });
        } catch (e) {
          resolve({ statusCode: res.statusCode, headers: res.headers, raw: data });
        }
      });
    });

    req.on('error', reject);

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function fetchEvaluatedSupabaseStudents() {
  console.log('[1/2] Membaca data calon santri yang SUDAH DIUJI dari Supabase...');
  const res = await httpsRequest({
    hostname: SUPABASE_HOST,
    path: '/rest/v1/students?select=id,noTes,lembaga,status,kelulusan,nilaiAkhir,data&status=eq.SUDAH%20DIUJI',
    method: 'GET',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
    }
  });

  if (res.statusCode !== 200 || !Array.isArray(res.body)) {
    throw new Error(`Gagal membaca data dari Supabase (HTTP ${res.statusCode}): ${res.raw}`);
  }

  return res.body;
}

async function sendMilestoneToHijrah(id, action) {
  return await httpsRequest({
    hostname: HIJRAH_HOST,
    path: `/api/v1/pendaftaran/${encodeURIComponent(id)}/milestone`,
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + HIJRAH_TOKEN,
      'Content-Type': 'application/json'
    }
  }, { action });
}

async function updateStudentHijrahSyncStatus(id, currentData, hijrahStatusNote) {
  const updatedData = {
    ...(currentData || {}),
    hijrahSyncedAt: new Date().toISOString(),
    hijrahMilestone: hijrahStatusNote
  };

  await httpsRequest({
    hostname: SUPABASE_HOST,
    path: `/rest/v1/students?id=eq.${encodeURIComponent(id)}`,
    method: 'PATCH',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      'Prefer': 'return=minimal'
    }
  }, { data: updatedData });
}

async function runPush() {
  try {
    if (TARGET_LEMBAGA_FILTER.size > 0) {
      console.log(`-> Filter lembaga aktif: ${Array.from(TARGET_LEMBAGA_FILTER).join(', ')}`);
    } else {
      console.log('-> Filter lembaga: SEMUA');
    }

    const allEvaluatedStudents = await fetchEvaluatedSupabaseStudents();
    const list = allEvaluatedStudents.filter(s => isTargetLembaga(s.lembaga));
    console.log(`-> Ditemukan ${list.length} santri berstatus 'SUDAH DIUJI'.`);

    if (list.length === 0) {
      console.log('Tidak ada data hasil tes yang perlu dikirim.');
      return;
    }

    console.log('\n[2/2] Mengirim milestone ke Hijrah API...');
    let successCount = 0;
    let failedCount = 0;

    for (const s of list) {
      const nama = s.data?.namaSiswa || 'Santri';
      const id = s.id;
      const kelulusan = String(s.kelulusan || '').toUpperCase().trim();
      const isLulus = kelulusan === 'LULUS';

      // Validasi UUID Hijrah
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      if (!isUuid) {
        console.log(`  [-] Lewati ${nama} (ID ${id} bukan format UUID Hijrah)`);
        continue;
      }

      const expectedMilestone = isLulus ? 'tes + lulus' : 'tes';
      if (s.data?.hijrahMilestone === expectedMilestone && s.data?.hijrahSyncedAt) {
        // Sudah sinkron dengan milestone yang sama, tidak perlu dikirim ulang
        continue;
      }

      console.log(`\n  -> Memproses: ${nama} (${s.noTes})`);
      console.log(`     Lembaga   : ${s.lembaga}`);
      console.log(`     Nilai     : ${s.nilaiAkhir}`);
      console.log(`     Kelulusan : ${kelulusan}`);

      // 1. Kirim action 'tes'
      const resTes = await sendMilestoneToHijrah(id, 'tes');
      if (resTes.statusCode === 200) {
        console.log(`     [OK] action: tes berhasil dikirim`);
      } else {
        console.error(`     [FAIL] action: tes gagal (HTTP ${resTes.statusCode}): ${resTes.raw}`);
        failedCount++;
        continue;
      }

      let syncMilestoneNote = 'tes';

      // 2. Jika kelulusan LULUS, kirim action 'lulus'
      if (isLulus) {
        const resLulus = await sendMilestoneToHijrah(id, 'lulus');
        if (resLulus.statusCode === 200) {
          console.log(`     [OK] action: lulus berhasil dikirim`);
          syncMilestoneNote = 'tes + lulus';
          successCount++;
        } else {
          console.error(`     [FAIL] action: lulus gagal (HTTP ${resLulus.statusCode}): ${resLulus.raw}`);
          failedCount++;
        }
      } else {
        console.log(`     [INFO] Santri ${kelulusan}, milestone tetap di tahap 'tes'`);
        successCount++;
      }

      // Update timestamp sinkronisasi di database SiPAKSa
      try {
        await updateStudentHijrahSyncStatus(id, s.data, syncMilestoneNote);
      } catch (e) {}
    }

    console.log(`\n========================================`);
    console.log(`Selesai Memperbarui Milestone di Hijrah!`);
    console.log(`Berhasil : ${successCount}`);
    if (failedCount > 0) {
      console.log(`Gagal    : ${failedCount}`);
    }
    console.log(`========================================\n`);

  } catch (err) {
    console.error('Error saat push milestone:', err);
    process.exit(1);
  }
}

runPush();
