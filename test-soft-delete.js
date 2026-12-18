// Script untuk menguji implementasi soft delete
// Jalankan dengan: node test-soft-delete.js

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, addDoc, getDocs, query, where, updateDoc, doc, Timestamp } = require('firebase/firestore');

// Konfigurasi Firebase (sesuaikan dengan konfigurasi Anda)
const firebaseConfig = {
  // Tambahkan konfigurasi Firebase Anda di sini
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function testSoftDelete() {
  console.log('🧪 Memulai test soft delete...\n');

  try {
    // 1. Tambah data test
    console.log('1. Menambahkan data test...');
    const testViolation = {
      tanggal: Timestamp.now(),
      namaSantri: 'Test Santri',
      kelas: 'X-A',
      tingkat: 'SMA',
      jenisPelanggaran: 'Test Pelanggaran',
      keterangan: 'Data test untuk soft delete',
      pointsAdded: 5,
      pencatatId: 'test-user',
      pencatatNama: 'Test User',
      isDeleted: false
    };

    const docRef = await addDoc(collection(db, 'pelanggaran'), testViolation);
    console.log(`✅ Data test berhasil ditambahkan dengan ID: ${docRef.id}\n`);

    // 2. Verifikasi data ada
    console.log('2. Memverifikasi data ada...');
    const q = query(collection(db, 'pelanggaran'), where('namaSantri', '==', 'Test Santri'));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      console.log('❌ Data test tidak ditemukan');
      return;
    }
    
    const testDoc = querySnapshot.docs[0];
    console.log(`✅ Data test ditemukan: ${testDoc.data().jenisPelanggaran}\n`);

    // 3. Soft delete data
    console.log('3. Melakukan soft delete...');
    await updateDoc(doc(db, 'pelanggaran', testDoc.id), {
      isDeleted: true,
      deletedAt: Timestamp.now(),
      deletedBy: 'test-admin'
    });
    console.log('✅ Soft delete berhasil dilakukan\n');

    // 4. Verifikasi data tidak muncul dalam query normal
    console.log('4. Memverifikasi data tidak muncul dalam query normal...');
    const normalQuery = query(collection(db, 'pelanggaran'), where('namaSantri', '==', 'Test Santri'));
    const normalSnapshot = await getDocs(normalQuery);
    
    const activeData = normalSnapshot.docs.filter(doc => !doc.data().isDeleted);
    if (activeData.length === 0) {
      console.log('✅ Data tidak muncul dalam query normal (soft delete berfungsi)');
    } else {
      console.log('❌ Data masih muncul dalam query normal');
    }

    // 5. Verifikasi data masih ada dengan filter isDeleted
    console.log('\n5. Memverifikasi data masih ada dengan filter isDeleted...');
    const deletedQuery = query(
      collection(db, 'pelanggaran'), 
      where('namaSantri', '==', 'Test Santri'),
      where('isDeleted', '==', true)
    );
    const deletedSnapshot = await getDocs(deletedQuery);
    
    if (!deletedSnapshot.empty) {
      const deletedData = deletedSnapshot.docs[0].data();
      console.log(`✅ Data yang dihapus ditemukan:`);
      console.log(`   - Jenis Pelanggaran: ${deletedData.jenisPelanggaran}`);
      console.log(`   - Deleted At: ${deletedData.deletedAt?.toDate()}`);
      console.log(`   - Deleted By: ${deletedData.deletedBy}`);
    } else {
      console.log('❌ Data yang dihapus tidak ditemukan');
    }

    // 6. Restore data
    console.log('\n6. Mengembalikan data (restore)...');
    await updateDoc(doc(db, 'pelanggaran', testDoc.id), {
      isDeleted: false,
      deletedAt: null,
      deletedBy: null
    });
    console.log('✅ Data berhasil dikembalikan\n');

    // 7. Verifikasi data muncul kembali
    console.log('7. Memverifikasi data muncul kembali...');
    const restoredQuery = query(collection(db, 'pelanggaran'), where('namaSantri', '==', 'Test Santri'));
    const restoredSnapshot = await getDocs(restoredQuery);
    
    const restoredData = restoredSnapshot.docs.filter(doc => !doc.data().isDeleted);
    if (restoredData.length > 0) {
      console.log('✅ Data berhasil dikembalikan dan muncul kembali');
    } else {
      console.log('❌ Data tidak muncul setelah restore');
    }

    console.log('\n🎉 Test soft delete selesai!');

  } catch (error) {
    console.error('❌ Error selama test:', error);
  }
}

// Jalankan test
testSoftDelete();
