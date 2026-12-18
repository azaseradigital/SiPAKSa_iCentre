/**
 * Script Migrasi: raport_data Firebase RTDB → Cloudflare D1
 * - Ambil data updated_at antara 19 Sept 2026 s.d. 30 Sept 2026
 * - Abaikan data 1 Oktober ke atas (hasil generate tidak akurat)
 * - Handle struktur Firebase nested: rtdbData[key][subKey] = record
 *
 * Jalankan: node migrate-raport-firebase-to-d1.js
 */

const https = require('https');

const FIREBASE_DB_URL = 'https://sipaksa-icentre-874ee-default-rtdb.asia-southeast1.firebasedatabase.app';
const WORKER_URL      = 'https://sipaksa.azaseradigital.workers.dev';
const FROM_DATE       = '2026-09-19T00:00:00.000Z';
const TO_DATE         = '2026-09-30T23:59:59.999Z';

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse: ${e.message} | raw: ${data.slice(0,200)}`)); }
      });
    }).on('error', reject);
  });
}

function postJson(url, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const u = new URL(url);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  console.log('='.repeat(60));
  console.log('MIGRASI raport_data Firebase RTDB → Cloudflare D1');
  console.log(`Rentang: ${FROM_DATE.slice(0,10)} s.d. ${TO_DATE.slice(0,10)}`);
  console.log('='.repeat(60));

  // 1. Ambil dari Firebase RTDB
  console.log('\n[1/3] Mengambil data dari Firebase RTDB...');
  const rtdbData = await fetchJson(`${FIREBASE_DB_URL}/raport_data.json`);
  if (!rtdbData || typeof rtdbData !== 'object') {
    console.error('❌ Data kosong atau gagal diambil.'); process.exit(1);
  }
  const allKeys = Object.keys(rtdbData);
  console.log(`✅ Total record di Firebase: ${allKeys.length}`);

  // 2. Flatten nested struktur + filter tanggal
  console.log(`\n[2/3] Flatten & filter...`);
  const toMigrate = [];
  let cntOld = 0, cntNew = 0, cntNoDate = 0;

  for (const key of allKeys) {
    const val = rtdbData[key];
    if (!val || typeof val !== 'object') continue;

    const subKeys = Object.keys(val);
    const firstSub = val[subKeys[0]];

    // Deteksi nested vs flat
    let record;
    if (firstSub && typeof firstSub === 'object' && (firstSub.student_id || firstSub.updated_at || firstSub.exam_type)) {
      record = { ...firstSub, id: key };
    } else {
      record = { ...val, id: key };
    }

    const updatedAt = record.updated_at || record.created_at || '';
    if (!updatedAt)           { cntNoDate++; continue; }
    if (updatedAt > TO_DATE)  { cntNew++;    continue; }
    if (updatedAt < FROM_DATE){ cntOld++;    continue; }

    toMigrate.push({ key, record });
  }

  console.log(`✅ Akan dimigrasikan        : ${toMigrate.length}`);
  console.log(`   Dilewati (< 19 Sept)    : ${cntOld}`);
  console.log(`   Dilewati (> 30 Sept/1Okt): ${cntNew}  ← diabaikan sesuai instruksi`);
  console.log(`   Dilewati (tanpa tanggal): ${cntNoDate}`);

  if (toMigrate.length === 0) {
    console.log('\n⚠️  Tidak ada data untuk dimigrasikan.'); return;
  }

  console.log('\nPreview 5 record:');
  toMigrate.slice(0, 5).forEach(({ key, record }) => {
    console.log(`  ${key}`);
    console.log(`    updated_at        : ${record.updated_at}`);
    console.log(`    student_id        : ${record.student_id || '-'}`);
    console.log(`    catatan_pembimbing: ${(record.catatan_pembimbing || '').slice(0, 55)}`);
  });

  // 3. POST ke D1
  console.log(`\n[3/3] Mengirim ${toMigrate.length} record ke Cloudflare D1...`);
  let ok = 0, fail = 0;
  const failed = [];

  for (let i = 0; i < toMigrate.length; i++) {
    const { key, record } = toMigrate[i];
    try {
      const res = await postJson(`${WORKER_URL}/api/raport/data`, record);
      if (res.status === 200 || res.status === 201) {
        ok++;
      } else {
        fail++;
        failed.push({ key, status: res.status, err: JSON.stringify(res.body).slice(0, 80) });
        console.warn(`  ⚠️  [${i+1}] ${key} → HTTP ${res.status}`);
      }
    } catch (e) {
      fail++;
      failed.push({ key, status: 'ERR', err: e.message });
      console.error(`  ❌ [${i+1}] ${key} → ${e.message}`);
    }

    if ((i + 1) % 10 === 0 || i === toMigrate.length - 1)
      console.log(`  Progress ${i+1}/${toMigrate.length} — ✅ ${ok} berhasil  ❌ ${fail} gagal`);

    if (i % 20 === 19) await sleep(300);
  }

  // Laporan
  console.log('\n' + '='.repeat(60));
  console.log('HASIL MIGRASI');
  console.log('='.repeat(60));
  console.log(`✅ Berhasil : ${ok}`);
  console.log(`❌ Gagal    : ${fail}`);
  if (failed.length)
    failed.forEach(f => console.log(`  - ${f.key} | ${f.status} | ${f.err}`));

  // 4. Verifikasi
  console.log('\n[Verifikasi] Total D1 setelah migrasi...');
  try {
    const v = await fetchJson(`${WORKER_URL}/api/raport/all`);
    if (v.ok && v.data)
      console.log(`✅ Total record D1: ${Object.keys(v.data.savedRaportData || {}).length}`);
  } catch(e) { console.warn('Verifikasi gagal:', e.message); }

  console.log('\n✅ Selesai.');
}

main().catch(e => { console.error('FATAL:', e); process.exit(1); });
