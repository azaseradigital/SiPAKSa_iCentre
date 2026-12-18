/**
 * Browser Console Script V3: Update Dormitory Occupancy
 * 
 * Menggunakan Firebase Auth dari SiPAKSa app (bukan window._fb)
 * 
 * Cara pakai:
 * 1. Buka https://icentresmart.my.id/laporan-musyrif
 * 2. Login jika belum
 * 3. Tunggu 5 detik
 * 4. Buka Console (F12)
 * 5. Copy-paste script ini dan jalankan
 */

(async function() {
  console.log('═══════════════════════════════════════');
  console.log('  UPDATE OCCUPANCY ASRAMA - FIREBASE → D1');
  console.log('═══════════════════════════════════════\n');

  const occupancyData = [
    { name: 'Abu bakar', currentOccupancy: 13 },
    { name: 'Ali', currentOccupancy: 18 },
    { name: "Sa'ad", currentOccupancy: 18 },
    { name: "Sa'id", currentOccupancy: 18 },
    { name: 'Umar', currentOccupancy: 2 },
    { name: 'Ustman', currentOccupancy: 17 },
    { name: 'Zaid', currentOccupancy: 17 }
  ];

  const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';

  try {
    console.log(`🔗 Menghubungkan ke: ${API_BASE}\n`);

    // Step 1: Dapatkan Firebase auth instance
    console.log('🔍 Mencari Firebase Auth instance...');
    
    let firebaseAuth = null;
    let currentUser = null;
    let token = null;
    
    // Cara 1: Coba akses Firebase langsung dari global object
    if (window.firebase && window.firebase.auth) {
      firebaseAuth = window.firebase.auth();
      currentUser = firebaseAuth.currentUser;
      console.log('✅ Menemukan Firebase via window.firebase\n');
    }
    
    // Cara 2: Coba cari dari React root (jika ada)
    if (!currentUser) {
      // Cari Firebase config atau auth instance yang mungkin tersimpan
      const possibleKeys = Object.keys(window).filter(k => 
        k.includes('firebase') || k.includes('auth') || k.includes('_fb')
      );
      
      if (possibleKeys.length > 0) {
        console.log('🔍 Ditemukan keys:', possibleKeys.slice(0, 5));
        
        for (const key of possibleKeys) {
          const obj = window[key];
          if (obj && obj.auth && obj.auth.currentUser) {
            firebaseAuth = obj.auth;
            currentUser = firebaseAuth.currentUser;
            console.log(`✅ Menemukan auth via window.${key}\n`);
            break;
          }
        }
      }
    }
    
    // Cara 3: Ambil token dari localStorage/sessionStorage
    if (!currentUser) {
      const storedToken = localStorage.getItem('token') || 
                         sessionStorage.getItem('token') ||
                         localStorage.getItem('firebase_token') ||
                         sessionStorage.getItem('firebase_token');
      
      if (storedToken) {
        token = storedToken;
        console.log('✅ Menggunakan token dari storage\n');
      } else {
        console.warn('️  Tidak menemukan user yang login!\n');
        console.log('📝 Instruksi:');
        console.log('   1. Pastikan sudah login di https://icentresmart.my.id');
        console.log('   2. Refresh halaman (F5)');
        console.log('   3. Tunggu 5-10 detik');
        console.log('   4. Jalankan script lagi\n');
        throw new Error('User tidak ditemukan. Silakan login ulang.');
      }
    }
    
    // Jika punya currentUser tapi belum punya token, ambil ID token
    if (currentUser && !token) {
      console.log('🔑 Mengambil ID token dari user...');
      token = await currentUser.getIdToken();
      console.log('✅ Token berhasil diambil\n');
    }

    // Step 2: Fetch daftar asrama dari D1
    console.log('📖 Memuat data asrama dari D1...');
    const res = await fetch(`${API_BASE}/api/dormitories?includeInactive=true`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!res.ok) {
      if (res.status === 401) {
        throw new Error('Token expired atau tidak valid. Silakan logout dan login ulang.');
      }
      throw new Error(`Gagal memuat asrama: HTTP ${res.status}`);
    }

    const json = await res.json();
    const dormitories = json.data || [];
    
    console.log(`✅ Ditemukan ${dormitories.length} asrama di D1\n`);

    // Step 3: Update occupancy
    console.log('🔄 Memulai update occupancy...\n');
    
    const updates = [];
    const errors = [];

    for (const target of occupancyData) {
      const matched = dormitories.find(d => 
        d.name.toLowerCase().includes(target.name.toLowerCase())
      );

      if (!matched) {
        console.warn(`️  Asrama "${target.name}" tidak ditemukan di D1`);
        errors.push({ name: target.name, reason: 'not_found' });
        continue;
      }

      console.log(` ${matched.name}: ${matched.currentOccupancy || 0} → ${target.currentOccupancy}`);

      try {
        const updateRes = await fetch(`${API_BASE}/api/dormitories/${matched.id}`, {
          method: 'PATCH',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            currentOccupancy: target.currentOccupancy
          })
        });

        if (!updateRes.ok) {
          const errText = await updateRes.text();
          throw new Error(errText || `HTTP ${updateRes.status}`);
        }

        updates.push({
          id: matched.id,
          name: matched.name,
          oldOccupancy: matched.currentOccupancy,
          newOccupancy: target.currentOccupancy
        });

        console.log(`   ✅ Berhasil diupdate\n`);
      } catch (err) {
        console.error(`    Gagal: ${err.message}\n`);
        errors.push({ name: matched.name, error: err.message });
      }
    }

    // Summary
    console.log('═══════════════════════════════════════');
    console.log('  HASIL UPDATE');
    console.log('═══════════════════════════════════════\n');
    console.log(`✅ Berhasil diupdate: ${updates.length} asrama`);
    console.log(`❌ Gagal: ${errors.length} asrama\n`);

    if (updates.length > 0) {
      console.log('Detail yang berhasil:');
      updates.forEach(u => {
        console.log(`  • ${u.name}: ${u.oldOccupancy || 0} → ${u.newOccupancy} santri`);
      });
    }

    if (errors.length > 0) {
      console.log('\nDetail yang gagal:');
      errors.forEach(e => {
        console.log(`  • ${e.name}: ${e.error || e.reason}`);
      });
    }

    console.log('\n═══════════════════════════════════════');
    console.log('  SELESAI!');
    console.log('═══════════════════════════════════════');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
  }
})();
