const admin = require('firebase-admin');
const { getFirestore, Timestamp, DocumentReference, GeoPoint } = require('firebase-admin/firestore');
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
});

const db = getFirestore(app);

const TIMESTAMP = new Date().toISOString().replace(/[:.]/g, '-');
const EXPORT_DIR = path.join(__dirname, 'firestore-export-' + TIMESTAMP);

if (!fs.existsSync(EXPORT_DIR)) {
  fs.mkdirSync(EXPORT_DIR, { recursive: true });
}

const stats = {
  collections: 0,
  subcollections: 0,
  documents: 0,
  errors: []
};

function isTimestamp(val) {
  if (val === null || val === undefined) return false;
  if (Timestamp && val instanceof Timestamp) return true;
  if (val.constructor && val.constructor.name === 'Timestamp') return true;
  if (typeof val.seconds === 'number' && typeof val.nanoseconds === 'number' && typeof val.toDate === 'function') return true;
  return false;
}

function isDocumentReference(val) {
  if (val === null || val === undefined) return false;
  if (DocumentReference && val instanceof DocumentReference) return true;
  if (val.constructor && val.constructor.name === 'DocumentReference') return true;
  if (val.firestore && val.path && typeof val.collection === 'function') return true;
  return false;
}

function isGeoPoint(val) {
  if (val === null || val === undefined) return false;
  if (GeoPoint && val instanceof GeoPoint) return true;
  if (val.constructor && val.constructor.name === 'GeoPoint') return true;
  if (typeof val.latitude === 'number' && typeof val.longitude === 'number') return true;
  return false;
}

function serializeValue(value) {
  if (value === null || value === undefined) {
    return null;
  }

  if (isTimestamp(value)) {
    return {
      __type__: 'Timestamp',
      _seconds: value.seconds,
      _nanoseconds: value.nanoseconds,
      _iso: value.toDate ? value.toDate().toISOString() : new Date(value.seconds * 1000).toISOString()
    };
  }

  if (isDocumentReference(value)) {
    return {
      __type__: 'DocumentReference',
      _path: value.path
    };
  }

  if (isGeoPoint(value)) {
    return {
      __type__: 'GeoPoint',
      _latitude: value.latitude,
      _longitude: value.longitude
    };
  }

  if (Array.isArray(value)) {
    return value.map(item => serializeValue(item));
  }

  if (typeof value === 'object') {
    if (value.constructor && value.constructor.name !== 'Object') {
      try {
        const plainObj = JSON.parse(JSON.stringify(value));
        return serializeValue(plainObj);
      } catch (e) {
        const result = {};
        for (const [key, val] of Object.entries(value)) {
          result[key] = serializeValue(val);
        }
        return result;
      }
    }
    const result = {};
    for (const [key, val] of Object.entries(value)) {
      result[key] = serializeValue(val);
    }
    return result;
  }

  return value;
}

async function exportSubcollections(docRef, docPath) {
  const subcollections = await docRef.listCollections();
  const subcollectionsData = {};

  for (const subColl of subcollections) {
    stats.subcollections++;
    const subCollPath = `${docPath}/${subColl.id}`;
    console.log(`      📁 Subcollection: ${subCollPath}`);

    const subDocs = [];
    const subSnapshot = await subColl.get();

    for (const subDoc of subSnapshot.docs) {
      stats.documents++;
      const subDocData = serializeValue(subDoc.data());
      const subDocPath = `${subCollPath}/${subDoc.id}`;

      const nestedSubcols = await exportSubcollections(subDoc.ref, subDocPath);

      subDocs.push({
        __id__: subDoc.id,
        __path__: subDocPath,
        ...subDocData,
        ...(Object.keys(nestedSubcols).length > 0 ? { __subcollections__: nestedSubcols } : {})
      });

      process.stdout.write(`        ✔️  ${subDoc.id}\r`);
    }

    subcollectionsData[subColl.id] = subDocs;
  }

  return subcollectionsData;
}

async function exportCollection(collRef, collName) {
  console.log(`\n📂 Exporting collection: ${collName}`);
  console.log('─'.repeat(60));

  stats.collections++;
  const documents = [];
  const snapshot = await collRef.get();

  for (const doc of snapshot.docs) {
    try {
      stats.documents++;
      const docData = serializeValue(doc.data());
      const docPath = `${collName}/${doc.id}`;

      const subcols = await exportSubcollections(doc.ref, docPath);

      documents.push({
        __id__: doc.id,
        __path__: docPath,
        ...docData,
        ...(Object.keys(subcols).length > 0 ? { __subcollections__: subcols } : {})
      });

      process.stdout.write(`  ✔️  ${doc.id} (${stats.documents} docs)\r`);
    } catch (err) {
      const errMsg = `Error on doc ${collName}/${doc.id}: ${err.message}`;
      console.error(`\n    ❌ ${errMsg}`);
      stats.errors.push(errMsg);
    }
  }

  process.stdout.write('\n');

  return {
    __name__: collName,
    __count__: documents.length,
    documents: documents
  };
}

async function exportAll() {
  console.log('\n🔥 FIRESTORE FULL EXPORT');
  console.log('═'.repeat(60));
  console.log(`📁 Project ID: icentre-attauhid`);
  console.log(`📅 Export time : ${new Date().toLocaleString('id-ID')}`);
  console.log(`💾 Output dir  : ${EXPORT_DIR}`);
  console.log('═'.repeat(60));

  try {
    const allCollections = await db.listCollections();
    console.log(`\n🔍 Menemukan ${allCollections.length} collection(s) utama\n`);

    const exportData = {
      __meta__: {
        projectId: 'icentre-attauhid',
        exportedAt: new Date().toISOString(),
        timestamp: TIMESTAMP,
        version: '1.0'
      },
      collections: {}
    };

    for (const coll of allCollections) {
      const result = await exportCollection(coll, coll.id);
      exportData.collections[coll.id] = result;

      const collFile = path.join(EXPORT_DIR, `${coll.id}.json`);
      fs.writeFileSync(collFile, JSON.stringify(result, null, 2), 'utf-8');
      console.log(`  💾 Saved: ${coll.id}.json (${result.__count__} dokumen)`);
    }

    const summaryFile = path.join(EXPORT_DIR, '__SUMMARY__.json');
    const summary = {
      ...exportData.__meta__,
      stats: {
        totalCollections: stats.collections,
        totalSubcollections: stats.subcollections,
        totalDocuments: stats.documents,
        totalErrors: stats.errors.length,
        collections: Object.fromEntries(
          Object.entries(exportData.collections).map(([name, data]) => [
            name, {
              documents: data.__count__,
              subcollections: countSubcollections(data)
            }
          ])
        )
      },
      errors: stats.errors.length > 0 ? stats.errors : undefined
    };
    fs.writeFileSync(summaryFile, JSON.stringify(summary, null, 2), 'utf-8');

    const fullExportFile = path.join(EXPORT_DIR, '__FULL_EXPORT__.json');
    fs.writeFileSync(fullExportFile, JSON.stringify(exportData, null, 2), 'utf-8');

    console.log('\n' + '═'.repeat(60));
    console.log('✅ EXPORT SELESAI!');
    console.log('─'.repeat(60));
    console.log(`  📚 Collection utama     : ${stats.collections}`);
    console.log(`  📁 Subcollection total  : ${stats.subcollections}`);
    console.log(`  📄 Dokumen total        : ${stats.documents}`);
    console.log(`  ⚠️  Error               : ${stats.errors.length}`);
    console.log('─'.repeat(60));
    console.log(`  📦 Full export file     : __FULL_EXPORT__.json`);
    console.log(`  📊 Summary file         : __SUMMARY__.json`);
    console.log(`  📂 Folder output        : ${EXPORT_DIR}`);
    console.log('═'.repeat(60));

    process.exit(0);
  } catch (err) {
    console.error('\n❌ FATAL ERROR:', err);
    process.exit(1);
  }
}

function countSubcollections(collData) {
  let count = 0;
  for (const doc of collData.documents) {
    if (doc.__subcollections__) {
      count += Object.keys(doc.__subcollections__).length;
      for (const subColl of Object.values(doc.__subcollections__)) {
        for (const subDoc of subColl) {
          if (subDoc.__subcollections__) {
            count += Object.keys(subDoc.__subcollections__).length;
          }
        }
      }
    }
  }
  return count;
}

exportAll();
