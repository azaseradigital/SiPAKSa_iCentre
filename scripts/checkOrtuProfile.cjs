'use strict';
const path = require('path');
const SA_PATH = path.join(__dirname, '../Backup/sipaksa-icentre-874ee-firebase-adminsdk-fbsvc-666af8c996.json');
const D1_BASE = 'https://sipaksa.azaseradigital.workers.dev';

const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const app = initializeApp({ credential: cert(require(SA_PATH)) }, 'search-google');
const db = getFirestore(app);

const https = require('https');
function fetchD1(url) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    https.get({ hostname: u.hostname, path: u.pathname + u.search }, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch { resolve(d); } });
    }).on('error', reject);
  });
}

async function main() {
  const TARGET_EMAIL = 'arnysucirachmawati@gmail.com';
  
  console.log(`🔍 Mencari akun: ${TARGET_EMAIL}\n`);
  
  const snap = await db.collection('users').where('email', '==', TARGET_EMAIL).get();
  
  if (snap.empty) {
    console.log('❌ Tidak ditemukan di Firestore `users`');
    console.log('   → Akun Google ini belum pernah menautkan santri / profil belum tersimpan\n');
  } else {
    for (const d of snap.docs) {
      const data = d.data();
      const ids = Array.isArray(data.santriIds) ? data.santriIds
        : (data.santriId ? [data.santriId] : []);
      console.log(`✅ Ditemukan!`);
      console.log(`   UID       : ${d.id}`);
      console.log(`   nama      : ${data.displayName || data.nama || '-'}`);
      console.log(`   role      : ${data.role || '-'}`);
      console.log(`   santriIds : ${JSON.stringify(ids)}`);
      
      for (const sid of ids) {
        const res = await fetchD1(`${D1_BASE}/api/students/${sid}`).catch(() => null);
        if (res && res.ok && res.data) {
          console.log(`   ✅ D1[${sid}] → ${res.data.nama} (${res.data.tingkat} ${res.data.kelas})`);
        } else {
          console.log(`   ❌ D1[${sid}] → TIDAK DITEMUKAN! (ID lama/salah)`);
          // Coba cari Mahesa untuk fix
          const mahesa = await fetchD1(`${D1_BASE}/api/students?search=Mahesa+Putra&status=all&limit=5`);
          if (mahesa && mahesa.ok && mahesa.data) {
            console.log(`\n   Mahesa di D1:`);
            mahesa.data.forEach(s => console.log(`     id=${s.id} | ${s.nama} | nis=${s.nis}`));
          }
        }
      }
    }
  }
  
  // Juga cek di Mahesa D1 - ambil id_santri untuk panduan
  console.log('\n📋 Data Mahesa di D1 (untuk referensi):');
  const mahesa = await fetchD1(`${D1_BASE}/api/students/XtIiagBAlvCWZdDMaT4k`).catch(() => null);
  if (mahesa && mahesa.ok && mahesa.data) {
    const s = mahesa.data;
    console.log(`   id         : ${s.id}`);
    console.log(`   nama       : ${s.nama}`);
    console.log(`   nis        : ${s.nis}`);
    console.log(`   id_santri  : ${s.id_santri}`);
    console.log(`   tingkat    : ${s.tingkat}`);
    console.log(`   tanggalLahir: ${s.tanggalLahir}`);
  }
  
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
