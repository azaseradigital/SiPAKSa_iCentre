/**
 * fetch-hijrah-data.cjs
 * Mengunduh seluruh data pendaftaran, siswa, dan kelas dari Hijrah API
 * dengan penanganan DNS IPv4 (family: 4) dan cursor pagination.
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const HIJRAH_TOKEN = process.env.HIJRAH_TOKEN;
if (!HIJRAH_TOKEN) {
  throw new Error('Set environment variable HIJRAH_TOKEN sebelum menjalankan script ini.');
}
const HIJRAH_HOST = 'app.hijrah-attauhid.or.id';
const agent = new https.Agent({ keepAlive: false, family: 4 });

function httpsGet(pathUrl) {
  return new Promise((resolve, reject) => {
    const req = https.get({
      hostname: HIJRAH_HOST,
      path: pathUrl,
      agent: agent,
      headers: {
        'Authorization': 'Bearer ' + HIJRAH_TOKEN,
        'Accept': 'application/json'
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json });
        } catch (e) {
          reject(new Error(`Failed to parse JSON (HTTP ${res.statusCode}): ${data.slice(0, 200)}`));
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error('Request timed out'));
    });
  });
}

async function fetchAll(endpoint, limit = 30) {
  console.log(`\n[+] Mengunduh data ${endpoint}...`);
  const all = [];
  let cursor = null;
  let page = 0;

  do {
    const query = new URLSearchParams({ limit: String(limit) });
    if (cursor) query.set('cursor', cursor);

    let res;
    let retries = 3;
    while (retries > 0) {
      try {
        res = await httpsGet(`/api/v1/${endpoint}?${query.toString()}`);
        if (res.status === 200) break;
        if (res.status === 429) {
          console.log('    Rate limit hit, menunggu 2 detik...');
          await new Promise(r => setTimeout(r, 2000));
        } else {
          throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
        }
      } catch (err) {
        retries--;
        if (retries === 0) throw err;
        console.log(`    Retry ${3 - retries} untuk ${endpoint} (${err.message})...`);
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    const items = res.body?.data || [];
    all.push(...items);
    page++;
    cursor = res.body?.pagination?.has_more ? res.body?.pagination?.next_cursor : null;
    process.stdout.write(`    Halaman ${page}: ${items.length} data (Total: ${all.length})\r`);
  } while (cursor);

  console.log(`\n    Selesai! Total ${endpoint}: ${all.length}`);
  return all;
}

async function main() {
  const scratchDir = path.resolve(__dirname, '../../scratch');
  if (!fs.existsSync(scratchDir)) fs.mkdirSync(scratchDir, { recursive: true });

  // 1. Pendaftaran
  const pendaftaran = await fetchAll('pendaftaran', 100);
  fs.writeFileSync(path.join(scratchDir, 'hijrah_pendaftaran.json'), JSON.stringify(pendaftaran, null, 2), 'utf8');

  // 2. Kelas
  const kelas = await fetchAll('kelas', 30);
  fs.writeFileSync(path.join(scratchDir, 'hijrah_kelas.json'), JSON.stringify(kelas, null, 2), 'utf8');

  // 3. Siswa
  const siswa = await fetchAll('siswa', 30);
  fs.writeFileSync(path.join(scratchDir, 'hijrah_siswa.json'), JSON.stringify(siswa, null, 2), 'utf8');

  console.log('\n[V] Semua data Hijrah tersimpan di scratch/*.json!');
}

main().catch(err => {
  console.error('\n[X] Error:', err);
  process.exit(1);
});
