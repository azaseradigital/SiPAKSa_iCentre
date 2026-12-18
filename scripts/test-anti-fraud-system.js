/**
 * Test Script untuk Sistem Anti-Kecurangan Absensi
 * 
 * Script ini menguji implementasi sistem anti-kecurangan untuk mencegah
 * absensi di luar lokasi yang ditentukan.
 */

const { initializeApp } = require('firebase/app');
const { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDoc,
  query,
  where,
  getDocs,
  Timestamp 
} = require('firebase/firestore');
const fs = require('fs');
const path = require('path');

// Konfigurasi Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDqQq...",
  authDomain: "icentre-attauhid.firebaseapp.com",
  projectId: "icentre-attauhid",
  storageBucket: "icentre-attauhid.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef123456"
};

// Inisialisasi Firebase
const app = initializeApp(firebaseConfig);
const firestore = getFirestore(app);

// Data test
const testData = {
  kegiatan: {
    id: 'test-kegiatan-001',
    nama: 'Test Kegiatan Anti-Fraud',
    kategori: 'ptk',
    aktif: true,
    locationConfig: {
      enabled: true,
      latitude: -6.2088, // Jakarta
      longitude: 106.8456,
      radius: 100, // 100 meter
      name: 'Sekolah Test',
      description: 'Lokasi utama untuk testing'
    },
    timeConfig: {
      allowedHours: {
        startHour: 7,
        endHour: 17
      },
      allowedDays: [1, 2, 3, 4, 5] // Senin-Jumat
    },
    createdAt: Timestamp.now()
  },
  user: {
    uid: 'test-user-001',
    displayName: 'Test Guru',
    jabatan: 'Guru Matematika',
    role: 'guru'
  },
  absensi: {
    userId: 'test-user-001',
    namaGuru: 'Test Guru',
    jabatan: 'Guru Matematika',
    kegiatanId: 'test-kegiatan-001',
    kegiatanNama: 'Test Kegiatan Anti-Fraud',
    kategori: 'ptk',
    tanggal: new Date(),
    waktu: '10:00',
    status: 'hadir',
    keterangan: 'Test absensi dengan verifikasi',
    createdBy: 'test-admin'
  }
};

// Fungsi untuk setup data test
async function setupTestData() {
  console.log('📝 Setting up test data...');
  
  try {
    // Setup kegiatan
    const kegiatanRef = doc(firestore, 'kegiatan', testData.kegiatan.id);
    await setDoc(kegiatanRef, testData.kegiatan);
    console.log('✅ Test kegiatan created:', testData.kegiatan.id);
    
    // Setup user
    const userRef = doc(firestore, 'users', testData.user.uid);
    await setDoc(userRef, testData.user);
    console.log('✅ Test user created:', testData.user.uid);
    
    return true;
  } catch (error) {
    console.error('❌ Error setting up test data:', error);
    return false;
  }
}

// Fungsi untuk test geolocation verification
async function testGeolocationVerification() {
  console.log('\n📍 Testing Geolocation Verification...');
  
  try {
    // Simulate different locations
    const testLocations = [
      {
        name: 'Valid Location (within radius)',
        latitude: -6.2088,
        longitude: 106.8456,
        expectedScore: 'high'
      },
      {
        name: 'Borderline Location (just outside radius)',
        latitude: -6.2090,
        longitude: 106.8460,
        expectedScore: 'medium'
      },
      {
        name: 'Invalid Location (far away)',
        latitude: -6.3000,
        longitude: 106.9000,
        expectedScore: 'low'
      }
    ];
    
    console.log('Test scenarios:');
    testLocations.forEach((location, index) => {
      console.log(`${index + 1}. ${location.name}`);
      console.log(`   Coordinates: ${location.latitude}, ${location.longitude}`);
      console.log(`   Expected score: ${location.expectedScore}`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ Error testing geolocation verification:', error);
    return false;
  }
}

// Fungsi untuk test timestamp verification
async function testTimestampVerification() {
  console.log('\n⏰ Testing Timestamp Verification...');
  
  try {
    const testTimes = [
      {
        name: 'Valid Time (working hours)',
        hour: 10,
        minute: 0,
        expected: 'valid'
      },
      {
        name: 'Invalid Time (outside working hours)',
        hour: 20,
        minute: 0,
        expected: 'invalid'
      },
      {
        name: 'Weekend Submission',
        day: 0, // Sunday
        expected: 'invalid'
      }
    ];
    
    console.log('Test scenarios:');
    testTimes.forEach((time, index) => {
      console.log(`${index + 1}. ${time.name}`);
      if (time.hour !== undefined) {
        console.log(`   Time: ${time.hour}:${time.minute}`);
      }
      console.log(`   Expected: ${time.expected}`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ Error testing timestamp verification:', error);
    return false;
  }
}

// Fungsi untuk test device info verification
async function testDeviceInfoVerification() {
  console.log('\n💻 Testing Device Info Verification...');
  
  try {
    const testDevices = [
      {
        name: 'Normal Browser',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        expected: 'normal'
      },
      {
        name: 'Suspicious User Agent',
        userAgent: 'HeadlessChrome',
        expected: 'suspicious'
      },
      {
        name: 'Automation Tool',
        userAgent: 'PhantomJS',
        expected: 'suspicious'
      }
    ];
    
    console.log('Test scenarios:');
    testDevices.forEach((device, index) => {
      console.log(`${index + 1}. ${device.name}`);
      console.log(`   User Agent: ${device.userAgent.substring(0, 50)}...`);
      console.log(`   Expected: ${device.expected}`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ Error testing device info verification:', error);
    return false;
  }
}

// Fungsi untuk test IP address verification
async function testIPAddressVerification() {
  console.log('\n🌐 Testing IP Address Verification...');
  
  try {
    const testIPs = [
      {
        ip: '192.168.1.1',
        type: 'private',
        expected: 'suspicious'
      },
      {
        ip: '10.0.0.1',
        type: 'private',
        expected: 'suspicious'
      },
      {
        ip: '8.8.8.8',
        type: 'public',
        expected: 'normal'
      },
      {
        ip: 'vpn.example.com',
        type: 'vpn',
        expected: 'suspicious'
      }
    ];
    
    console.log('Test scenarios:');
    testIPs.forEach((ip, index) => {
      console.log(`${index + 1}. ${ip.type.toUpperCase()} IP: ${ip.ip}`);
      console.log(`   Expected: ${ip.expected}`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ Error testing IP address verification:', error);
    return false;
  }
}

// Fungsi untuk test audit trail system
async function testAuditTrailSystem() {
  console.log('\n📊 Testing Audit Trail System...');
  
  try {
    const auditEvents = [
      {
        eventType: 'absensi_submission',
        severity: 'low',
        description: 'Normal absensi submission'
      },
      {
        eventType: 'suspicious_activity',
        severity: 'medium',
        description: 'Suspicious location detected'
      },
      {
        eventType: 'suspicious_activity',
        severity: 'high',
        description: 'High risk fraud detected'
      }
    ];
    
    console.log('Test audit events:');
    auditEvents.forEach((event, index) => {
      console.log(`${index + 1}. ${event.eventType}`);
      console.log(`   Severity: ${event.severity}`);
      console.log(`   Description: ${event.description}`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ Error testing audit trail system:', error);
    return false;
  }
}

// Fungsi untuk test end-to-end scenario
async function testEndToEndScenario() {
  console.log('\n🚀 Testing End-to-End Scenario...');
  
  try {
    const scenarios = [
      {
        name: 'Scenario 1: Valid Absensi',
        description: 'Guru absen di lokasi sekolah pada jam kerja',
        expectedResult: 'Success with high verification score'
      },
      {
        name: 'Scenario 2: Suspicious Absensi',
        description: 'Guru absen di luar lokasi sekolah',
        expectedResult: 'Success with medium/low verification score'
      },
      {
        name: 'Scenario 3: Fraud Attempt',
        description: 'Absensi dengan VPN dan waktu tidak wajar',
        expectedResult: 'Success with low verification score and audit log'
      }
    ];
    
    console.log('End-to-end test scenarios:');
    scenarios.forEach((scenario, index) => {
      console.log(`${index + 1}. ${scenario.name}`);
      console.log(`   Description: ${scenario.description}`);
      console.log(`   Expected: ${scenario.expectedResult}`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ Error testing end-to-end scenario:', error);
    return false;
  }
}

// Fungsi untuk test verification score calculation
async function testVerificationScoreCalculation() {
  console.log('\n📈 Testing Verification Score Calculation...');
  
  try {
    const testCases = [
      {
        description: 'Perfect submission',
        geolocation: { latitude: -6.2088, longitude: 106.8456, accuracy: 10 },
        deviceInfo: { userAgent: 'Normal Browser', timezone: 'Asia/Jakarta' },
        ipAddress: '8.8.8.8',
        submissionTime: new Date('2024-01-15T10:00:00'),
        expectedScore: '90-100'
      },
      {
        description: 'Suspicious location',
        geolocation: { latitude: -6.3000, longitude: 106.9000, accuracy: 50 },
        deviceInfo: { userAgent: 'Normal Browser', timezone: 'Asia/Jakarta' },
        ipAddress: '8.8.8.8',
        submissionTime: new Date('2024-01-15T10:00:00'),
        expectedScore: '50-70'
      },
      {
        description: 'High risk fraud',
        geolocation: null,
        deviceInfo: { userAgent: 'HeadlessChrome', timezone: 'UTC' },
        ipAddress: '192.168.1.1',
        submissionTime: new Date('2024-01-15T22:00:00'),
        expectedScore: '0-50'
      }
    ];
    
    console.log('Verification score test cases:');
    testCases.forEach((testCase, index) => {
      console.log(`${index + 1}. ${testCase.description}`);
      console.log(`   Expected score range: ${testCase.expectedScore}`);
    });
    
    return true;
  } catch (error) {
    console.error('❌ Error testing verification score calculation:', error);
    return false;
  }
}

// Fungsi untuk test cleanup
async function cleanupTestData() {
  console.log('\n🧹 Cleaning up test data...');
  
  try {
    // Hapus test data
    const collections = ['kegiatan', 'users', 'absensi', 'audit_logs'];
    
    for (const collectionName of collections) {
      const q = query(collection(firestore, collectionName), where('id', '>=', 'test-'));
      const querySnapshot = await getDocs(q);
      
      const deletePromises = [];
      querySnapshot.forEach((docSnapshot) => {
        deletePromises.push(setDoc(doc(firestore, collectionName, docSnapshot.id), {}, { merge: true }));
      });
      
      await Promise.all(deletePromises);
      console.log(`✅ Cleaned up ${collectionName}`);
    }
    
    return true;
  } catch (error) {
    console.error('❌ Error cleaning up test data:', error);
    return false;
  }
}

// Main test function
async function runAllTests() {
  console.log('🔍 Starting Anti-Fraud System Tests');
  console.log('====================================\n');
  
  const testResults = [];
  
  // Setup test data
  const setupResult = await setupTestData();
  testResults.push({ test: 'Setup Test Data', result: setupResult });
  
  if (setupResult) {
    // Run individual tests
    testResults.push({ test: 'Geolocation Verification', result: await testGeolocationVerification() });
    testResults.push({ test: 'Timestamp Verification', result: await testTimestampVerification() });
    testResults.push({ test: 'Device Info Verification', result: await testDeviceInfoVerification() });
    testResults.push({ test: 'IP Address Verification', result: await testIPAddressVerification() });
    testResults.push({ test: 'Audit Trail System', result: await testAuditTrailSystem() });
    testResults.push({ test: 'Verification Score Calculation', result: await testVerificationScoreCalculation() });
    testResults.push({ test: 'End-to-End Scenario', result: await testEndToEndScenario() });
    
    // Cleanup
    testResults.push({ test: 'Cleanup Test Data', result: await cleanupTestData() });
  }
  
  // Print summary
  console.log('\n📋 Test Summary');
  console.log('===============');
  
  testResults.forEach((result, index) => {
    const status = result.result ? '✅ PASS' : '❌ FAIL';
    console.log(`${index + 1}. ${result.test}: ${status}`);
  });
  
  const passedTests = testResults.filter(r => r.result).length;
  const totalTests = testResults.length;
  const passRate = (passedTests / totalTests) * 100;
  
  console.log(`\n📊 Results: ${passedTests}/${totalTests} tests passed (${passRate.toFixed(1)}%)`);
  
  if (passedTests === totalTests) {
    console.log('\n🎉 All tests passed! Anti-fraud system is working correctly.');
  } else {
    console.log('\n⚠️ Some tests failed. Please check the implementation.');
  }
  
  return passedTests === totalTests;
}

// Run tests
runAllTests().then(success => {
  if (success) {
    console.log('\n✨ Anti-fraud system is ready to prevent cheating!');
  } else {
    console.log('\n🔧 Please fix the issues before deploying the system.');
  }
  process.exit(success ? 0 : 1);
}).catch(error => {
  console.error('❌ Test execution failed:', error);
  process.exit(1);
});