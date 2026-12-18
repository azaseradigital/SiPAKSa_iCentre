// Script untuk membersihkan data test yang tertinggal
// Jalankan dengan: node cleanup-test-data.js

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where, deleteDoc } = require('firebase/firestore');

// Konfigurasi Firebase (sesuaikan dengan konfigurasi Anda)
const firebaseConfig = {
  // Tambahkan konfigurasi Firebase Anda di sini
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function cleanupTestData() {
  console.log('🧹 Memulai pembersihan data test...\n');

  try {
    // Cari data test berdasarkan nama santri
    console.log('1. Mencari data test...');
    const q = query(collection(db, 'pelanggaran'), where('namaSantri', '==', 'Test Santri'));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      console.log('✅ Tidak ada data test yang ditemukan');
      return;
    }

    console.log(`📋 Ditemukan ${querySnapshot.size} data test untuk dibersihkan\n`);

    // Hapus semua data test
    console.log('2. Menghapus data test...');
    const deletePromises = querySnapshot.docs.map(doc => {
      console.log(`   - Menghapus: ${doc.data().jenisPelanggaran} (ID: ${doc.id})`);
      return deleteDoc(doc.ref);
    });

    await Promise.all(deletePromises);
    console.log('\n✅ Semua data test berhasil dihapus');

  } catch (error) {
    console.error('❌ Error selama pembersihan:', error);
  }
}

// Jalankan cleanup
cleanupTestData();
