const admin = require('firebase-admin');
const serviceAccount = require('./service-account.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app/"
});

const db = admin.database();

async function check() {
  const studentsSnap = await db.ref('students').once('value');
  const students = studentsSnap.val() || {};
  
  const total = Object.keys(students).length;
  console.log(`Total students in RTDB: ${total}`);

  const statusCounts = {};
  const classCounts = {};
  const levelCounts = {};

  Object.values(students).forEach(s => {
    const status = s.status || 'Aktif';
    statusCounts[status] = (statusCounts[status] || 0) + 1;

    const kelas = s.kelas || 'No Class';
    classCounts[kelas] = (classCounts[kelas] || 0) + 1;

    const tingkat = s.tingkat || 'No Level';
    levelCounts[tingkat] = (levelCounts[tingkat] || 0) + 1;
  });

  console.log("\nStatus Breakdown:");
  console.log(statusCounts);

  console.log("\nLevel (Tingkat) Breakdown:");
  console.log(levelCounts);

  console.log("\nClass (Kelas) Breakdown:");
  console.log(classCounts);

  process.exit(0);
}

check().catch(err => {
  console.error(err);
  process.exit(1);
});
