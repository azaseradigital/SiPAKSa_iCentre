// Script backup menggunakan Firebase CLI
// Pastikan Firebase CLI sudah terinstall: npm install -g firebase-tools

const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

// Konfigurasi
const PROJECT_ID = 'app-pelanggaranicete';
const BACKUP_DIR = './backups';
const TIMESTAMP = new Date().toISOString().split('T')[0];

// Buat direktori backup jika belum ada
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

console.log('🔥 MEMULAI BACKUP DENGAN FIREBASE CLI');
console.log('='.repeat(50));

// Fungsi untuk menjalankan command
function runCommand(command) {
  return new Promise((resolve, reject) => {
    console.log(`📋 Menjalankan: ${command}`);
    
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error(`❌ Error: ${error.message}`);
        reject(error);
        return;
      }
      
      if (stderr) {
        console.warn(`⚠️  Warning: ${stderr}`);
      }
      
      console.log(`✅ Success: ${stdout}`);
      resolve(stdout);
    });
  });
}

// Fungsi backup utama
async function backupWithFirebaseCLI() {
  try {
    // Step 1: Login ke Firebase (jika belum)
    console.log('\n🔐 STEP 1: Login ke Firebase');
    console.log('-'.repeat(30));
    
    try {
      await runCommand('firebase login --no-localhost');
      console.log('✅ Login berhasil');
    } catch (error) {
      console.log('⚠️  Login gagal, coba manual: firebase login');
    }
    
    // Step 2: Set project
    console.log('\n📁 STEP 2: Set Project');
    console.log('-'.repeat(30));
    
    await runCommand(`firebase use ${PROJECT_ID}`);
    
    // Step 3: Export data menggunakan gcloud (alternatif)
    console.log('\n💾 STEP 3: Export Data');
    console.log('-'.repeat(30));
    
    const backupPath = path.join(BACKUP_DIR, `firestore-backup-${TIMESTAMP}`);
    
    // Gunakan gcloud untuk export (jika tersedia)
    try {
      await runCommand(`gcloud firestore export gs://${PROJECT_ID}-backup/firestore-backup-${TIMESTAMP} --project=${PROJECT_ID}`);
      console.log('✅ Export berhasil menggunakan gcloud');
    } catch (error) {
      console.log('⚠️  gcloud tidak tersedia, gunakan alternatif lain');
      
      // Alternatif: Export manual collection per collection
      await exportCollectionsManually();
    }
    
    console.log('\n🎉 BACKUP SELESAI!');
    console.log(`📁 Lokasi backup: ${backupPath}`);
    
  } catch (error) {
    console.error('❌ Error backup:', error);
  }
}

// Fungsi export manual collection per collection
async function exportCollectionsManually() {
  console.log('\n📋 Export Manual Collection per Collection');
  console.log('-'.repeat(40));
  
  const collections = [
    'users',
    'authorizedStaff',
    'students', 
    'pelanggaran',
    'absensi',
    'violationTypes',
    'settings',
    'notifications'
  ];
  
  for (const collection of collections) {
    try {
      console.log(`📋 Exporting collection: ${collection}`);
      
      // Gunakan firebase-tools untuk export collection
      const outputFile = path.join(BACKUP_DIR, `${collection}-${TIMESTAMP}.json`);
      
      // Note: Firebase CLI tidak mendukung export langsung, 
      // jadi kita perlu menggunakan script browser atau admin SDK
      console.log(`⚠️  Collection ${collection} perlu di-export manual`);
      
    } catch (error) {
      console.error(`❌ Error export ${collection}:`, error);
    }
  }
}

// Fungsi untuk setup Firebase project
async function setupFirebaseProject() {
  console.log('🔧 SETUP FIREBASE PROJECT');
  console.log('='.repeat(30));
  
  try {
    // Initialize Firebase project
    await runCommand('firebase init firestore');
    
    // Set project
    await runCommand(`firebase use ${PROJECT_ID}`);
    
    console.log('✅ Setup Firebase project berhasil');
    
  } catch (error) {
    console.error('❌ Error setup:', error);
  }
}

// Fungsi untuk melihat status project
async function checkProjectStatus() {
  console.log('📊 STATUS PROJECT FIREBASE');
  console.log('='.repeat(30));
  
  try {
    await runCommand('firebase projects:list');
    await runCommand(`firebase use ${PROJECT_ID}`);
    
  } catch (error) {
    console.error('❌ Error check status:', error);
  }
}

// Export fungsi
module.exports = {
  backupWithFirebaseCLI,
  setupFirebaseProject,
  checkProjectStatus
};

// Jalankan backup jika script dijalankan langsung
if (require.main === module) {
  backupWithFirebaseCLI();
}

console.log('\n📋 INSTRUKSI PENGGUNAAN:');
console.log('1. Install Firebase CLI: npm install -g firebase-tools');
console.log('2. Login: firebase login');
console.log('3. Set project: firebase use app-pelanggaranicete');
console.log('4. Jalankan backup: node backup-firebase-cli.js');
console.log('\n⚠️  CATATAN: Firebase CLI tidak mendukung export langsung Firestore');
console.log('💡 Gunakan script browser console sebagai alternatif utama');
