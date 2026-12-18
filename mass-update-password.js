const admin = require('firebase-admin');
const fs = require('fs');

/**
 * CONFIGURATION
 */
const NEW_PASSWORD = 'sdita123'; // Password baru yang akan diterapkan ke semua user
const SERVICE_ACCOUNT_PATH = './service-account.json'; // Pastikan file ini ada di folder yang sama

// Daftar email guru SDITA dari gambar yang Anda berikan
const TEACHER_EMAILS = [
  'zaskia@sdita.id',
  'yeni@sdita.id',
  'shofiyyah@sdita.id',
  'sheira@sdita.id',
  'raisa.carissa@sdita.id',
  'rahma@sdita.id',
  'praninda@sdita.id',
  'kholis@sdita.id',
  'nur.azizah@sdita.id',
  'nazori@sdita.id',
  'elhafizh@sdita.id',
  'dila@sdita.id',
  'shelamita@sdita.id',
  'desi.sandra@sdita.id',
  'annisa@sdita.id',
  'affiah@sdita.id',
  'rahmah@sdita.id',
  'raisa@sdita.id',
  'sapitri@sdita.id',
  'wahito@sdita.id',
  'romadhona@sdita.id',
  'afifah@sdita.id'
];

/**
 * INITIALIZATION
 */
if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error('❌ Error: service-account.json tidak ditemukan!');
  console.log('Silakan pastikan file service-account.json ada di folder yang sama dengan script ini.');
  process.exit(1);
}

const serviceAccount = require(SERVICE_ACCOUNT_PATH);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

/**
 * MAIN EXECUTION
 */
async function massUpdatePasswords() {
  console.log('🚀 Memulai proses update password masal...');
  console.log(`🔑 Password Baru: ${NEW_PASSWORD}`);
  console.log('--------------------------------------------');

  let successCount = 0;
  let failCount = 0;

  for (const email of TEACHER_EMAILS) {
    try {
      // 1. Cari user berdasarkan email
      const userRecord = await admin.auth().getUserByEmail(email);
      
      // 2. Update password
      await admin.auth().updateUser(userRecord.uid, {
        password: NEW_PASSWORD
      });

      console.log(`✅ Berhasil: ${email}`);
      successCount++;
    } catch (error) {
      if (error.code === 'auth/user-not-found') {
        console.log(`⚠️ Lewati: ${email} (User tidak ditemukan di Firebase)`);
      } else {
        console.error(`❌ Gagal: ${email} -> ${error.message}`);
      }
      failCount++;
    }
  }

  console.log('--------------------------------------------');
  console.log('🎉 PROSES SELESAI!');
  console.log(`✅ Total Berhasil: ${successCount}`);
  console.log(`❌ Total Gagal/Lewat: ${failCount}`);
  console.log('--------------------------------------------');
  console.log(`Sekarang guru-guru tersebut bisa login dengan password: ${NEW_PASSWORD}`);
  
  process.exit(0);
}

massUpdatePasswords();
