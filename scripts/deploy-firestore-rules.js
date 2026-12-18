// Script untuk deploy Firestore security rules
// Jalankan dengan: node scripts/deploy-firestore-rules.js

const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');

const execPromise = util.promisify(exec);

async function deployFirestoreRules() {
  console.log('🚀 Memulai deploy Firestore security rules...\n');

  try {
    // Cek apakah Firebase CLI sudah terinstall
    console.log('🔍 Checking Firebase CLI installation...');
    try {
      await execPromise('firebase --version');
      console.log('✅ Firebase CLI sudah terinstall\n');
    } catch (error) {
      console.log('❌ Firebase CLI tidak ditemukan');
      console.log('📦 Install dengan: npm install -g firebase-tools');
      console.log('🔗 Atau kunjungi: https://firebase.google.com/docs/cli');
      return;
    }

    // Cek apakah sudah login ke Firebase
    console.log('🔍 Checking Firebase login status...');
    try {
      await execPromise('firebase projects:list');
      console.log('✅ Sudah login ke Firebase\n');
    } catch (error) {
      console.log('❌ Belum login ke Firebase');
      console.log('🔐 Login dengan: firebase login');
      return;
    }

    // Cek file rules
    const rulesPath = path.join(__dirname, '..', 'firestore.rules');
    if (!fs.existsSync(rulesPath)) {
      console.log(`❌ File rules tidak ditemukan: ${rulesPath}`);
      return;
    }

    const rulesContent = fs.readFileSync(rulesPath, 'utf8');
    console.log('📄 Rules content preview:');
    console.log('─'.repeat(50));
    console.log(rulesContent.substring(0, 500) + '...');
    console.log('─'.repeat(50));
    console.log('');

    // Deploy rules
    console.log('🚀 Deploying Firestore rules...');
    const { stdout, stderr } = await execPromise('firebase deploy --only firestore:rules');
    
    console.log('📋 Deploy output:');
    console.log(stdout);
    
    if (stderr) {
      console.log('⚠️  Warnings/Errors:');
      console.log(stderr);
    }

    console.log('\n🎉 Firestore rules berhasil di-deploy!');
    console.log('\n📊 Rules yang telah di-deploy:');
    console.log('  1. Collection: users - Role-based access control');
    console.log('  2. Collection: absensi - CRUD dengan permission check');
    console.log('  3. Collection: kegiatan - Read all, Write admin only');
    console.log('  4. Collection: settings - Read all, Write admin only');
    console.log('  5. Existing collections: tetap dipertahankan');

  } catch (error) {
    console.error('❌ Error during deployment:', error.message);
    if (error.stdout) console.log('Stdout:', error.stdout);
    if (error.stderr) console.log('Stderr:', error.stderr);
  }
}

// Jalankan deploy
deployFirestoreRules();