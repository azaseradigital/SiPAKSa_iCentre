// Script untuk test Firestore queries setelah indexes dibuat
// Jalankan dengan: node scripts/test-absensi-queries.js

const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

// Initialize Firebase Admin SDK
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: 'https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app'
});

const db = admin.firestore();

async function testQueries() {
  console.log('🧪 Memulai test Firestore queries untuk Absensi PTK...\n');
  
  const testResults = {
    passed: 0,
    failed: 0,
    tests: []
  };

  try {
    // Test 1: Query by date range (tanpa kategori)
    console.log('📅 Test 1: Query by date range (tanpa kategori)');
    try {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      
      const query1 = db.collection('absensi')
        .where('tanggal', '>=', admin.firestore.Timestamp.fromDate(startDate))
        .where('tanggal', '<=', admin.firestore.Timestamp.fromDate(endDate))
        .orderBy('tanggal', 'desc');
      
      const snapshot1 = await query1.get();
      console.log(`  ✅ Berhasil: ${snapshot1.size} documents found`);
      testResults.passed++;
      testResults.tests.push({ name: 'Query by date range', status: 'passed', count: snapshot1.size });
    } catch (error) {
      console.log(`  ❌ Gagal: ${error.message}`);
      testResults.failed++;
      testResults.tests.push({ name: 'Query by date range', status: 'failed', error: error.message });
    }

    // Test 2: Query by date range dengan kategori 'tahsin'
    console.log('\n📅 Test 2: Query by date range dengan kategori "tahsin"');
    try {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      
      const query2 = db.collection('absensi')
        .where('kategori', '==', 'tahsin')
        .where('tanggal', '>=', admin.firestore.Timestamp.fromDate(startDate))
        .where('tanggal', '<=', admin.firestore.Timestamp.fromDate(endDate))
        .orderBy('tanggal', 'desc');
      
      const snapshot2 = await query2.get();
      console.log(`  ✅ Berhasil: ${snapshot2.size} documents found`);
      testResults.passed++;
      testResults.tests.push({ name: 'Query by date range with kategori tahsin', status: 'passed', count: snapshot2.size });
    } catch (error) {
      console.log(`  ❌ Gagal: ${error.message}`);
      testResults.failed++;
      testResults.tests.push({ name: 'Query by date range with kategori tahsin', status: 'failed', error: error.message });
    }

    // Test 3: Query by date range dengan kategori 'ptk'
    console.log('\n📅 Test 3: Query by date range dengan kategori "ptk"');
    try {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      
      const query3 = db.collection('absensi')
        .where('kategori', '==', 'ptk')
        .where('tanggal', '>=', admin.firestore.Timestamp.fromDate(startDate))
        .where('tanggal', '<=', admin.firestore.Timestamp.fromDate(endDate))
        .orderBy('tanggal', 'desc');
      
      const snapshot3 = await query3.get();
      console.log(`  ✅ Berhasil: ${snapshot3.size} documents found`);
      testResults.passed++;
      testResults.tests.push({ name: 'Query by date range with kategori ptk', status: 'passed', count: snapshot3.size });
    } catch (error) {
      console.log(`  ❌ Gagal: ${error.message}`);
      testResults.failed++;
      testResults.tests.push({ name: 'Query by date range with kategori ptk', status: 'failed', error: error.message });
    }

    // Test 4: Query by user ID
    console.log('\n👤 Test 4: Query by user ID');
    try {
      const query4 = db.collection('absensi')
        .where('userId', '==', 'guru001')
        .orderBy('tanggal', 'desc');
      
      const snapshot4 = await query4.get();
      console.log(`  ✅ Berhasil: ${snapshot4.size} documents found`);
      testResults.passed++;
      testResults.tests.push({ name: 'Query by user ID', status: 'passed', count: snapshot4.size });
    } catch (error) {
      console.log(`  ❌ Gagal: ${error.message}`);
      testResults.failed++;
      testResults.tests.push({ name: 'Query by user ID', status: 'failed', error: error.message });
    }

    // Test 5: Query by kegiatan ID
    console.log('\n📚 Test 5: Query by kegiatan ID');
    try {
      const query5 = db.collection('absensi')
        .where('kegiatanId', '==', 'keg001')
        .orderBy('tanggal', 'desc');
      
      const snapshot5 = await query5.get();
      console.log(`  ✅ Berhasil: ${snapshot5.size} documents found`);
      testResults.passed++;
      testResults.tests.push({ name: 'Query by kegiatan ID', status: 'passed', count: snapshot5.size });
    } catch (error) {
      console.log(`  ❌ Gagal: ${error.message}`);
      testResults.failed++;
      testResults.tests.push({ name: 'Query by kegiatan ID', status: 'failed', error: error.message });
    }

    // Test 6: Complex query dengan multiple conditions
    console.log('\n🔍 Test 6: Complex query dengan multiple conditions');
    try {
      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-12-31');
      
      const query6 = db.collection('absensi')
        .where('kategori', '==', 'tahsin')
        .where('status', '==', 'hadir')
        .where('tanggal', '>=', admin.firestore.Timestamp.fromDate(startDate))
        .where('tanggal', '<=', admin.firestore.Timestamp.fromDate(endDate))
        .orderBy('tanggal', 'desc');
      
      const snapshot6 = await query6.get();
      console.log(`  ✅ Berhasil: ${snapshot6.size} documents found`);
      testResults.passed++;
      testResults.tests.push({ name: 'Complex query with multiple conditions', status: 'passed', count: snapshot6.size });
    } catch (error) {
      console.log(`  ❌ Gagal: ${error.message}`);
      testResults.failed++;
      testResults.tests.push({ name: 'Complex query with multiple conditions', status: 'failed', error: error.message });
    }

    // Summary
    console.log('\n📊 TEST SUMMARY');
    console.log('─'.repeat(50));
    console.log(`Total Tests: ${testResults.passed + testResults.failed}`);
    console.log(`✅ Passed: ${testResults.passed}`);
    console.log(`❌ Failed: ${testResults.failed}`);
    
    if (testResults.failed === 0) {
      console.log('\n🎉 SEMUA TES BERHASIL! Query Firestore berfungsi dengan baik.');
      console.log('Sistem Absensi PTK siap digunakan.');
    } else {
      console.log('\n⚠️  Beberapa tes gagal. Periksa Firestore indexes dan rules.');
      console.log('Failed tests:');
      testResults.tests.filter(t => t.status === 'failed').forEach(t => {
        console.log(`  - ${t.name}: ${t.error}`);
      });
    }

    // Display current indexes status
    console.log('\n📁 CURRENT FIRESTORE INDEXES:');
    console.log('─'.repeat(50));
    console.log('1. absensi: kategori ASC, tanggal DESC');
    console.log('2. absensi: userId ASC, tanggal DESC');
    console.log('3. absensi: kegiatanId ASC, tanggal DESC');
    console.log('4. absensi: namaSantri ASC, tanggal DESC');
    console.log('5. absensi: aktivitas ASC, tanggal ASC');

  } catch (error) {
    console.error('❌ Error during testing:', error);
  } finally {
    process.exit(testResults.failed === 0 ? 0 : 1);
  }
}

// Jalankan tests
testQueries();