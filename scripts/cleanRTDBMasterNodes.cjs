const { initializeApp } = require('firebase/app');
const { getDatabase, ref, get, set } = require('firebase/database');
const fs = require('fs');

const firebaseConfig = {
  apiKey: "AIzaSyAlJ-om8j_KBErCvfk5sS8dnD5YyJCKUxs",
  authDomain: "sipaksa-icentre-874ee.firebaseapp.com",
  databaseURL: "https://sipaksa-icentre-874ee-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "sipaksa-icentre-874ee",
  storageBucket: "sipaksa-icentre-874ee.firebasestorage.app",
  messagingSenderId: "675389195919",
  appId: "1:675389195919:web:696a27e4c85bd8ef0d12fa"
};

async function cleanRTDBMasterNodes() {
  const app = initializeApp(firebaseConfig);
  const rtdb = getDatabase(app);

  console.log('1. Membaca data node RTDB students & authorizedStaff untuk backup...');
  const [studentsSnap, staffSnap] = await Promise.all([
    get(ref(rtdb, 'students')),
    get(ref(rtdb, 'authorizedStaff'))
  ]);

  const backupData = {
    timestamp: new Date().toISOString(),
    students: studentsSnap.val() || null,
    authorizedStaff: staffSnap.val() || null
  };

  const backupFile = 'scripts/backup_rtdb_students_staff.json';
  fs.writeFileSync(backupFile, JSON.stringify(backupData, null, 2), 'utf8');
  console.log(`✓ Backup berhasil disimpan ke ${backupFile}`);
  console.log(`  - Students: ${studentsSnap.exists() ? Object.keys(studentsSnap.val()).length : 0} record`);
  console.log(`  - AuthorizedStaff: ${staffSnap.exists() ? Object.keys(staffSnap.val()).length : 0} record\n`);

  console.log('2. Menghapus node master duplikat di RTDB agar Cloudflare D1 menjadi Single Source of Truth...');
  await Promise.all([
    set(ref(rtdb, 'students'), null),
    set(ref(rtdb, 'authorizedStaff'), null)
  ]);

  console.log('✓ Node `students` di RTDB berhasil dikosongkan!');
  console.log('✓ Node `authorizedStaff` di RTDB berhasil dikosongkan!');
  console.log('\n3. Verifikasi ulang root RTDB...');
  const rootSnap = await get(ref(rtdb));
  if (!rootSnap.exists() || !rootSnap.val()) {
    console.log('RTDB sekarang bersih (0 node master).');
  } else {
    console.log('Sisa node di RTDB:');
    for (const [key, val] of Object.entries(rootSnap.val())) {
      console.log(`- ${key}: ${typeof val === 'object' && val !== null ? Object.keys(val).length : typeof val} record`);
    }
  }
}

cleanRTDBMasterNodes().catch(console.error);
