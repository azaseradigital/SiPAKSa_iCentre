const admin = require('firebase-admin');
const { getDatabase } = require('firebase-admin/database');
const fs = require('fs');
const path = require('path');

let serviceAccount;
try {
  serviceAccount = require('./service-account.json');
} catch (e1) {
  try {
    serviceAccount = require('./firebase-backup/serviceAccountKey.json');
  } catch (e2) {
    console.error('❌ Tidak menemukan service account key. Pastikan file service-account.json ada di root project atau di folder firebase-backup/');
    process.exit(1);
  }
}

const cert = (admin.credential && admin.credential.cert)
  ? admin.credential.cert(serviceAccount)
  : admin.cert(serviceAccount);

const app = admin.initializeApp({
  credential: cert,
  databaseURL: 'https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app'
}, 'rtdb-export');

const rtdb = getDatabase(app);

const TIMESTAMP = new Date().toISOString().replace(/[:.]/g, '-');
const EXPORT_DIR = path.join(__dirname, 'rtdb-export-' + TIMESTAMP);

if (!fs.existsSync(EXPORT_DIR)) {
  fs.mkdirSync(EXPORT_DIR, { recursive: true });
}

const stats = {
  totalNodes: 0,
  totalKeys: 0,
  errors: []
};

function analyzeStructure(data, depth = 0, pathSoFar = '/') {
  let nodeCount = 0;
  let keyCount = 0;

  if (data === null || data === undefined) {
    return { nodes: 0, keys: 0 };
  }

  if (typeof data !== 'object') {
    return { nodes: 0, keys: 1 };
  }

  if (Array.isArray(data)) {
    nodeCount++;
    for (let i = 0; i < data.length; i++) {
      const child = analyzeStructure(data[i], depth + 1, `${pathSoFar}${i}/`);
      nodeCount += child.nodes;
      keyCount += child.keys;
    }
    return { nodes: nodeCount, keys: keyCount };
  }

  const keys = Object.keys(data);
  keyCount += keys.length;
  nodeCount++;

  for (const key of keys) {
    const child = analyzeStructure(data[key], depth + 1, `${pathSoFar}${key}/`);
    nodeCount += child.nodes;
    keyCount += child.keys;
  }

  return { nodes: nodeCount, keys: keyCount };
}

async function exportNode(ref, nodePath, depth = 0) {
  const indent = '  '.repeat(depth);
  const displayPath = nodePath || '/ (root)';

  try {
    process.stdout.write(`${indent}📥 Exporting: ${displayPath} ...\r`);

    const snapshot = await ref.once('value');
    const data = snapshot.val();

    if (data === null || data === undefined) {
      console.log(`${indent}⚪ ${displayPath}: (kosong)`);
      return null;
    }

    const analysis = analyzeStructure(data);
    stats.totalNodes += analysis.nodes;
    stats.totalKeys += analysis.keys;

    const nodeName = nodePath.split('/').filter(Boolean).pop() || 'root';
    const safeName = nodeName.replace(/[<>:"/\\|?*]/g, '_');

    const subFile = path.join(EXPORT_DIR, `${safeName}.json`);
    fs.writeFileSync(subFile, JSON.stringify(data, null, 2), 'utf-8');

    const sizeKB = (fs.statSync(subFile).size / 1024).toFixed(1);
    console.log(`${indent}✅ ${displayPath}: ${analysis.keys} key, ${sizeKB} KB`);

    if (typeof data === 'object' && !Array.isArray(data) && data !== null) {
      const keys = Object.keys(data);
      const maxKeysToExpand = 1000;

      if (keys.length < maxKeysToExpand && depth < 2) {
        for (const key of keys) {
          if (typeof data[key] === 'object' && data[key] !== null) {
            await exportNode(ref.child(key), `${nodePath}/${key}`, depth + 1);
          }
        }
      } else if (keys.length >= maxKeysToExpand) {
        console.log(`${indent}  ⚡ (${keys.length} data poin, dipertahankan dalam file parent)`);
      }
    }

    return data;

  } catch (err) {
    const errMsg = `Error di ${displayPath}: ${err.message}`;
    console.error(`${indent}❌ ${errMsg}`);
    stats.errors.push(errMsg);
    return null;
  }
}

async function listTopLevelNodes() {
  console.log('\n🔍 Menemukan top-level nodes di RTDB...');
  console.log('─'.repeat(60));

  const rootSnap = await rtdb.ref('/').once('value');
  const rootData = rootSnap.val();

  if (!rootData || typeof rootData !== 'object') {
    console.log('⚠️  RTDB kosong atau tidak bisa dibaca');
    return [];
  }

  const topNodes = Object.keys(rootData);
  console.log(`✅ Menemukan ${topNodes.length} node utama:\n`);

  for (const node of topNodes) {
    const childData = rootData[node];
    const count = typeof childData === 'object' && childData !== null
      ? (Array.isArray(childData) ? childData.length : Object.keys(childData).length)
      : 1;
    console.log(`  📁 ${node} (${count} item)`);
  }

  return topNodes;
}

async function exportAll() {
  console.log('\n🔥 RTDB FULL EXPORT (Realtime Database)');
  console.log('═'.repeat(60));
  console.log(`📁 Project ID    : icentre-attauhid`);
  console.log(`🌐 Database URL  : https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app`);
  console.log(`📅 Waktu export  : ${new Date().toLocaleString('id-ID')}`);
  console.log(`💾 Folder output : ${EXPORT_DIR}`);
  console.log('═'.repeat(60));

  try {
    const topNodes = await listTopLevelNodes();

    console.log('\n📤 MULAI EXPORT');
    console.log('─'.repeat(60));

    const rootSnap = await rtdb.ref('/').once('value');
    const fullData = rootSnap.val();

    const rootFile = path.join(EXPORT_DIR, '__RTDB_FULL_EXPORT__.json');
    process.stdout.write('💾 Menyimpan full export (mungkin besar)... ');
    fs.writeFileSync(rootFile, JSON.stringify(fullData, null, 2), 'utf-8');
    const sizeMB = (fs.statSync(rootFile).size / 1024 / 1024).toFixed(2);
    console.log(`✅ ${sizeMB} MB`);

    for (const nodeName of topNodes) {
      await exportNode(rtdb.ref(`/${nodeName}`), `/${nodeName}`, 1);
    }

    const summaryFile = path.join(EXPORT_DIR, '__RTDB_SUMMARY__.json');
    const summary = {
      projectId: 'icentre-attauhid',
      databaseURL: 'https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app',
      exportedAt: new Date().toISOString(),
      timestamp: TIMESTAMP,
      version: '1.0',
      stats: {
        totalNodes: stats.totalNodes,
        totalKeys: stats.totalKeys,
        totalTopLevelNodes: topNodes.length,
        totalErrors: stats.errors.length,
        topLevelNodes: Object.fromEntries(
          topNodes.map(name => {
            try {
              const f = path.join(EXPORT_DIR, `${name}.json`);
              if (fs.existsSync(f)) {
                const raw = fs.readFileSync(f, 'utf-8');
                const parsed = JSON.parse(raw);
                const count = typeof parsed === 'object' && parsed !== null
                  ? (Array.isArray(parsed) ? parsed.length : Object.keys(parsed).length)
                  : 1;
                const sizeKB = (fs.statSync(f).size / 1024).toFixed(1);
                return [name, { items: count, sizeKB: parseFloat(sizeKB) }];
              }
              return [name, { items: 0, sizeKB: 0 }];
            } catch {
              return [name, { items: '?', sizeKB: 0 }];
            }
          })
        )
      },
      errors: stats.errors.length > 0 ? stats.errors : undefined
    };

    fs.writeFileSync(summaryFile, JSON.stringify(summary, null, 2), 'utf-8');

    console.log('\n' + '═'.repeat(60));
    console.log('✅ EXPORT RTDB SELESAI!');
    console.log('─'.repeat(60));
    console.log(`  📁 Top-level nodes   : ${topNodes.length}`);
    console.log(`  🌳 Total nested nodes: ${stats.totalNodes}`);
    console.log(`  🔑 Total keys        : ${stats.totalKeys}`);
    console.log(`  ⚠️  Error            : ${stats.errors.length}`);
    console.log('─'.repeat(60));
    console.log(`  📦 Full export file  : __RTDB_FULL_EXPORT__.json`);
    console.log(`  📊 Summary file      : __RTDB_SUMMARY__.json`);
    console.log(`  📂 Folder output     : ${EXPORT_DIR}`);
    console.log('═'.repeat(60));

    process.exit(0);
  } catch (err) {
    console.error('\n❌ FATAL ERROR:', err);
    process.exit(1);
  }
}

exportAll();
