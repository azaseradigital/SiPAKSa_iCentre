const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// 1. Konfigurasi Path
const SERVICE_ACCOUNT_PATH = path.join(__dirname, '..', 'service-account.json');
const BACKUP_DATA_PATH = path.join(__dirname, '..', 'database', 'FULL_BACKUP_Sipaksa.json');
const DEFAULT_PASSWORD = 'AtTauhid2026!';

// 2. Inisialisasi Firebase Admin
const serviceAccount = require(SERVICE_ACCOUNT_PATH);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app/"
});

const auth = admin.auth();
const db = admin.database();

async function importStaff() {
  console.log('--- Memulai Proses Impor Staff ---');

  if (!fs.existsSync(BACKUP_DATA_PATH)) {
    console.error(`Error: File backup tidak ditemukan di ${BACKUP_DATA_PATH}`);
    return;
  }

  const rawData = fs.readFileSync(BACKUP_DATA_PATH);
  const data = JSON.parse(rawData);
  const staffList = data.authorizedStaff;

  if (!staffList) {
    console.error('Error: Node "authorizedStaff" tidak ditemukan dalam backup.');
    return;
  }

  const keys = Object.keys(staffList);
  console.log(`Menemukan ${keys.length} data staff di backup.`);

  let successCount = 0;
  let skipCount = 0;
  let errorCount = 0;

  for (const id of keys) {
    const staff = staffList[id];
    const email = staff.email ? staff.email.toLowerCase().trim() : '';
    const name = staff.name || 'Staff Tanpa Nama';
    const position = staff.position || '';
    const institution = staff.lembaga || staff.institution || 'SMPITA';

    if (!email) {
      console.log(`[SKIP] ID: ${id} (${name}) - Tidak ada email.`);
      skipCount++;
      continue;
    }

    try {
      // A. Tentukan Role berdasarkan Posisi
      let role = 'viewer';
      if (position.includes('Admin')) {
        role = 'admin';
      } else if (position === 'Kepala Sekolah') {
        role = 'kepala_sekolah';
      } else if (position === 'Guru' || position === 'Guru Bidang') {
        role = 'guru';
      } else if (position === 'Guru Tahfidz') {
        role = 'guru_tahfidz';
      } else if (position === 'Musyrif' || position === 'Petugas Monitor' || position === 'Piket') {
        role = 'petugas_monitor';
      } else if (position === 'Wali Kelas') {
        role = 'guru';
      }

      // B. Buat User di Firebase Authentication
      let userRecord;
      try {
        userRecord = await auth.createUser({
          email: email,
          password: DEFAULT_PASSWORD,
          displayName: name,
        });
        console.log(`[AUTH] Berhasil membuat akun: ${email} (UID: ${userRecord.uid})`);
      } catch (authError) {
        if (authError.code === 'auth/email-already-exists') {
          console.log(`[AUTH] Akun sudah ada: ${email}. Mencoba sinkronisasi database saja.`);
          // Ambil user yang sudah ada
          userRecord = await auth.getUserByEmail(email);
        } else {
          throw authError;
        }
      }

      // C. Buat entri di /users Realtime Database
      const uid = userRecord.uid;
      const userRef = db.ref(`users/${uid}`);
      
      // Cek apakah data user sudah ada di DB
      const snapshot = await userRef.get();
      if (snapshot.exists()) {
        console.log(`[DB] Data user ${email} sudah ada di database. Melewati sinkronisasi (Skip).`);
        skipCount++;
      } else {
        await userRef.set({
          uid: uid,
          email: email,
          displayName: name,
          role: role,
          position: position,
          institution: institution,
          createdAt: new Date().toISOString(),
          isImported: true
        });
        console.log(`[DB] Berhasil menyimpan data profil: ${email}`);
        successCount++;
      }

    } catch (err) {
      console.error(`[ERROR] Gagal memproses ${email}:`, err.message);
      errorCount++;
    }
  }

  console.log('\n--- Hasil Akhir ---');
  console.log(`Berhasil: ${successCount}`);
  console.log(`Dilewati (Skip): ${skipCount}`);
  console.log(`Gagal: ${errorCount}`);
  console.log('-------------------');
  
  process.exit(0);
}

importStaff();
