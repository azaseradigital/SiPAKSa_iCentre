// Script untuk menguji pattern parsing notifikasi
// Jalankan dengan: node test-notification-parsing.js

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where } = require('firebase/firestore');

// Konfigurasi Firebase (sesuaikan dengan konfigurasi Anda)
const firebaseConfig = {
  // Tambahkan konfigurasi Firebase Anda di sini
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Fungsi parsing yang sama dengan script utama
function parseViolationMessage(message) {
  let violationMatch = null;
  let pattern = '';
  
  // Pattern 1: "Pelanggaran baru: Ahmad - Terlambat (+5 poin)"
  violationMatch = message.match(/Pelanggaran (?:baru|dihapus): (.+?) - (.+?) \((\+(\d+) poin)\)/);
  if (violationMatch) {
    pattern = 'Pattern 1';
    return {
      success: true,
      pattern,
      namaSantri: violationMatch[1].trim(),
      jenisPelanggaran: violationMatch[2].trim(),
      pointsAdded: parseInt(violationMatch[4]) || 1
    };
  }
  
  // Pattern 2: "Pelanggaran: Ahmad terlambat absen Pagi (+1 poin)."
  violationMatch = message.match(/Pelanggaran: (.+?) terlambat absen (.+?) \((\+(\d+) poin)\)/);
  if (violationMatch) {
    pattern = 'Pattern 2';
    return {
      success: true,
      pattern,
      namaSantri: violationMatch[1].trim(),
      jenisPelanggaran: `Terlambat ${violationMatch[2].trim()}`,
      pointsAdded: parseInt(violationMatch[4]) || 1
    };
  }
  
  // Pattern 3: "Ahmad terlambat absen Pagi (+1 poin)."
  violationMatch = message.match(/(.+?) terlambat absen (.+?) \((\+(\d+) poin)\)/);
  if (violationMatch) {
    pattern = 'Pattern 3';
    return {
      success: true,
      pattern,
      namaSantri: violationMatch[1].trim(),
      jenisPelanggaran: `Terlambat ${violationMatch[2].trim()}`,
      pointsAdded: parseInt(violationMatch[4]) || 1
    };
  }
  
  // Pattern 4: "Pelanggaran baru: Ahmad - Tidak memakai seragam (+3 poin)"
  violationMatch = message.match(/Pelanggaran (?:baru|dihapus): (.+?) - (.+?) \((\+(\d+) poin)\)/);
  if (violationMatch) {
    pattern = 'Pattern 4';
    return {
      success: true,
      pattern,
      namaSantri: violationMatch[1].trim(),
      jenisPelanggaran: violationMatch[2].trim(),
      pointsAdded: parseInt(violationMatch[4]) || 1
    };
  }
  
  return {
    success: false,
    pattern: 'Tidak dikenali',
    message: message
  };
}

async function testNotificationParsing() {
  console.log('🧪 MEMULAI TEST PARSING NOTIFIKASI\n');
  console.log('=' .repeat(50));

  try {
    // Ambil semua notifikasi pelanggaran
    console.log('📋 Mengambil data notifikasi...');
    const notificationsQuery = query(
      collection(db, 'notifications'),
      where('type', '==', 'violation')
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    
    if (notificationsSnapshot.empty) {
      console.log('❌ Tidak ada notifikasi pelanggaran yang ditemukan');
      return;
    }

    console.log(`📊 Total notifikasi: ${notificationsSnapshot.size}\n`);

    // Test parsing untuk setiap notifikasi
    let successCount = 0;
    let failCount = 0;
    const patternStats = new Map();
    const failedMessages = [];

    console.log('🔍 Testing parsing untuk setiap notifikasi:\n');

    notificationsSnapshot.forEach((doc, index) => {
      const data = doc.data();
      const message = data.message || '';
      const createdAt = data.createdAt?.toDate?.() || data.createdAt || new Date();
      
      console.log(`${index + 1}. [${createdAt.toLocaleDateString()}] ${message}`);
      
      const result = parseViolationMessage(message);
      
      if (result.success) {
        console.log(`   ✅ ${result.pattern}: ${result.namaSantri} - ${result.jenisPelanggaran} (+${result.pointsAdded} poin)`);
        successCount++;
        
        // Update pattern statistics
        patternStats.set(result.pattern, (patternStats.get(result.pattern) || 0) + 1);
      } else {
        console.log(`   ❌ Tidak dapat parse: ${message}`);
        failCount++;
        failedMessages.push(message);
      }
      
      console.log('');
    });

    // Ringkasan hasil
    console.log('📊 RINGKASAN HASIL TEST\n');
    console.log('-'.repeat(30));
    console.log(`✅ Berhasil parse: ${successCount} notifikasi`);
    console.log(`❌ Gagal parse: ${failCount} notifikasi`);
    console.log(`📋 Total: ${notificationsSnapshot.size} notifikasi`);
    console.log(`📈 Success rate: ${((successCount / notificationsSnapshot.size) * 100).toFixed(1)}%`);

    // Pattern statistics
    if (patternStats.size > 0) {
      console.log('\n📝 Statistik Pattern:');
      patternStats.forEach((count, pattern) => {
        console.log(`   - ${pattern}: ${count} notifikasi`);
      });
    }

    // Failed messages analysis
    if (failedMessages.length > 0) {
      console.log('\n⚠️  Pesan yang Gagal Parse:');
      failedMessages.forEach((message, index) => {
        console.log(`   ${index + 1}. ${message}`);
      });
      
      console.log('\n💡 Saran untuk Pattern Baru:');
      console.log('   Berdasarkan pesan yang gagal, pertimbangkan untuk menambahkan pattern baru.');
    }

    // Contoh pattern yang berhasil
    console.log('\n✅ Contoh Pattern yang Berhasil:');
    let exampleCount = 0;
    notificationsSnapshot.forEach(doc => {
      if (exampleCount < 3) {
        const data = doc.data();
        const message = data.message || '';
        const result = parseViolationMessage(message);
        
        if (result.success) {
          console.log(`   ${exampleCount + 1}. "${message}"`);
          console.log(`      → ${result.namaSantri} | ${result.jenisPelanggaran} | +${result.pointsAdded} poin`);
          exampleCount++;
        }
      }
    });

    // Rekomendasi
    console.log('\n💡 REKOMENDASI:');
    if (successCount / notificationsSnapshot.size >= 0.8) {
      console.log('✅ Parsing rate tinggi! Script pemulihan dapat dijalankan dengan aman.');
    } else if (successCount / notificationsSnapshot.size >= 0.5) {
      console.log('⚠️  Parsing rate sedang. Pertimbangkan untuk menambahkan pattern baru sebelum menjalankan pemulihan.');
    } else {
      console.log('❌ Parsing rate rendah. Perlu menambahkan pattern baru sebelum menjalankan pemulihan.');
    }

    console.log('\n🎉 TEST PARSING SELESAI!');
    console.log('=' .repeat(50));

  } catch (error) {
    console.error('❌ Error selama test:', error);
  }
}

// Test dengan data sample (jika tidak ada data di Firebase)
function testWithSampleData() {
  console.log('🧪 TEST DENGAN DATA SAMPLE\n');
  console.log('=' .repeat(50));

  const sampleMessages = [
    "Pelanggaran baru: Ahmad - Terlambat (+5 poin)",
    "Pelanggaran: Budi terlambat absen Pagi (+1 poin).",
    "Candra terlambat absen Kembali Asrama (+5 poin).",
    "Pelanggaran baru: Dedi - Tidak memakai seragam (+3 poin)",
    "Pelanggaran dihapus: Eko - Terlambat (+5 poin)",
    "Fani terlambat masuk sekolah (+2 poin).",
    "Pelanggaran: Gani tidak mengerjakan PR (+4 poin).",
    "Hani terlambat absen sore (+3 poin).",
    "Pelanggaran baru: Indra - Tidak shalat (+10 poin)",
    "Joko terlambat absen malam (+5 poin)."
  ];

  console.log('📋 Testing dengan data sample:\n');

  let successCount = 0;
  let failCount = 0;
  const patternStats = new Map();

  sampleMessages.forEach((message, index) => {
    console.log(`${index + 1}. ${message}`);
    
    const result = parseViolationMessage(message);
    
    if (result.success) {
      console.log(`   ✅ ${result.pattern}: ${result.namaSantri} - ${result.jenisPelanggaran} (+${result.pointsAdded} poin)`);
      successCount++;
      patternStats.set(result.pattern, (patternStats.get(result.pattern) || 0) + 1);
    } else {
      console.log(`   ❌ Tidak dapat parse: ${message}`);
      failCount++;
    }
    
    console.log('');
  });

  console.log('📊 RINGKASAN SAMPLE TEST:');
  console.log(`✅ Berhasil: ${successCount} pesan`);
  console.log(`❌ Gagal: ${failCount} pesan`);
  console.log(`📈 Success rate: ${((successCount / sampleMessages.length) * 100).toFixed(1)}%`);

  if (patternStats.size > 0) {
    console.log('\n📝 Pattern yang Dikenali:');
    patternStats.forEach((count, pattern) => {
      console.log(`   - ${pattern}: ${count} pesan`);
    });
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--sample')) {
    testWithSampleData();
  } else {
    await testNotificationParsing();
  }
}

// Jalankan script
main();
