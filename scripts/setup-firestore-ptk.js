// Script untuk setup Firestore database structure untuk Absen Tahsin - Kegiatan PTK
// Jalankan dengan: node scripts/setup-firestore-ptk.js

const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

// Initialize Firebase Admin SDK
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: 'https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app'
});

const db = admin.firestore();

// Data contoh untuk setup
const sampleData = {
  // Collection: users (data guru/admin)
  users: [
    {
      uid: 'guru001',
      email: 'guru1@icentre.com',
      displayName: 'Ahmad Syafii',
      role: 'guru',
      jabatan: 'Guru Tahsin',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      uid: 'guru002',
      email: 'guru2@icentre.com',
      displayName: 'Muhammad Ali',
      role: 'guru',
      jabatan: 'Guru PTK',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      uid: 'admin001',
      email: 'admin@icentre.com',
      displayName: 'Administrator',
      role: 'admin',
      jabatan: 'Admin Sistem',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }
  ],

  // Collection: kegiatan (daftar kegiatan Tahsin & PTK)
  kegiatan: [
    {
      id: 'keg001',
      nama: 'Tahsin Al-Quran Level 1',
      kategori: 'tahsin',
      aktif: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      id: 'keg002',
      nama: 'Tahsin Al-Quran Level 2',
      kategori: 'tahsin',
      aktif: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      id: 'keg003',
      nama: 'Workshop Metodologi Pengajaran',
      kategori: 'ptk',
      aktif: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      id: 'keg004',
      nama: 'Pelatihan Media Pembelajaran',
      kategori: 'ptk',
      aktif: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    }
  ],

  // Collection: absensi (data absensi contoh)
  absensi: [
    {
      userId: 'guru001',
      namaGuru: 'Ahmad Syafii',
      jabatan: 'Guru Tahsin',
      kegiatanId: 'keg001',
      kegiatanNama: 'Tahsin Al-Quran Level 1',
      kategori: 'tahsin',
      tanggal: admin.firestore.Timestamp.fromDate(new Date('2024-01-15')),
      waktu: '08:00',
      status: 'hadir',
      keterangan: 'Hadir tepat waktu',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: 'admin001'
    },
    {
      userId: 'guru002',
      namaGuru: 'Muhammad Ali',
      jabatan: 'Guru PTK',
      kegiatanId: 'keg003',
      kegiatanNama: 'Workshop Metodologi Pengajaran',
      kategori: 'ptk',
      tanggal: admin.firestore.Timestamp.fromDate(new Date('2024-01-15')),
      waktu: '10:00',
      status: 'hadir',
      keterangan: 'Mengikuti workshop',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: 'admin001'
    }
  ],

  // Collection: settings (pengaturan sistem)
  settings: [
    {
      key: 'system_name',
      value: 'Sistem Absensi Tahsin & Kegiatan PTK',
      description: 'Nama sistem absensi',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      key: 'default_timezone',
      value: 'Asia/Jakarta',
      description: 'Zona waktu default',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    },
    {
      key: 'email_notifications',
      value: 'true',
      description: 'Aktifkan notifikasi email',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }
  ]
};

async function setupDatabase() {
  console.log('🚀 Memulai setup Firestore database untuk Absen Tahsin - Kegiatan PTK...\n');

  try {
    // Setup collections
    for (const [collectionName, documents] of Object.entries(sampleData)) {
      console.log(`📁 Setup collection: ${collectionName}`);
      
      for (const docData of documents) {
        try {
          let docRef;
          
          if (docData.id) {
            // Gunakan ID yang sudah ditentukan
            docRef = db.collection(collectionName).doc(docData.id);
            delete docData.id; // Hapus id dari data
          } else {
            // Generate ID otomatis
            docRef = db.collection(collectionName).doc();
          }
          
          await docRef.set(docData);
          console.log(`  ✅ Created: ${docRef.id}`);
        } catch (error) {
          console.log(`  ❌ Error creating document: ${error.message}`);
        }
      }
      
      console.log('');
    }

    console.log('🎉 Setup database selesai!');
    console.log('\n📊 Struktur database yang telah dibuat:');
    console.log('  1. Collection: users (data guru/admin)');
    console.log('  2. Collection: kegiatan (daftar kegiatan Tahsin & PTK)');
    console.log('  3. Collection: absensi (data absensi)');
    console.log('  4. Collection: settings (pengaturan sistem)');
    
    // Test query untuk verifikasi
    console.log('\n🔍 Verifikasi data:');
    
    const absensiQuery = await db.collection('absensi').get();
    console.log(`  Total data absensi: ${absensiQuery.size}`);
    
    const kegiatanQuery = await db.collection('kegiatan').get();
    console.log(`  Total kegiatan: ${kegiatanQuery.size}`);
    
    const usersQuery = await db.collection('users').get();
    console.log(`  Total users: ${usersQuery.size}`);

  } catch (error) {
    console.error('❌ Error during setup:', error);
  } finally {
    process.exit(0);
  }
}

// Jalankan setup
setupDatabase();