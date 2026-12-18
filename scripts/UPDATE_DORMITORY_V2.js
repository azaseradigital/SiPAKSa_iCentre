/**
 * Browser Console Script V2: Update Dormitory Occupancy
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

    // Step 1: Cek apakah ada Firebase auth
    console.log('🔍 Mengecek status auth...');
    
    let token = null;
    let authMethod = '';
    
    // Coba Firebase auth
    if (typeof window !== 'undefined' && window._fb && window._fb.auth) {
      const user = window._fb.auth.currentUser;
      if (user) {
        token = await user.getIdToken();
        authMethod = 'Firebase Auth';
        console.log('✅ Menggunakan Firebase Auth\n');
      }
    }
    
    // Jika tidak ada Firebase, coba ambil dari localStorage/sessionStorage
    if (!token) {
      // Cek localStorage untuk token
      const storedToken = localStorage.getItem('firebase_token') || 
                         sessionStorage.getItem('firebase_token');
      if (storedToken) {
        token = storedToken;
        authMethod = 'Stored Token';
        console.log('✅ Menggunakan token dari storage\n');
      }
    }
    
    // Jika masih tidak ada, prompt user
    if (!token) {
      console.warn('⚠️  Tidak menemukan token auth!\n');
      console.log('📝 Instruksi:');
      console.log('   1. Pastikan Anda sudah login di https://icentresmart.my.id');
      console.log('   2. Refresh halaman (F5)');
      console.log('   3. Tunggu 5-10 detik sampai halaman fully loaded');
      console.log('   4. Jalankan script ini lagi\n');
      throw new Error('Auth token tidak ditemukan. Silakan login ulang.');
    }

    console.log(`📡 Auth method: ${authMethod}\n`);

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
        console.error(`   ❌ Gagal: ${err.message}\n`);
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
