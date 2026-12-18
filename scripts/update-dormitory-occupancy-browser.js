/**
 * Browser Console Script: Update Dormitory Occupancy from Firebase Backup
 * 
 * Cara pakai:
 * 1. Buka https://icentresmart.my.id dan login sebagai admin
 * 2. Buka Console (F12)
 * 3. Copy-paste script ini dan jalankan
 */

(async function updateDormitoryOccupancy() {
  console.log('═══════════════════════════════════════');
  console.log('  UPDATE OCCUPANCY ASRAMA - FIREBASE → D1');
  console.log('═══════════════════════════════════════\n');

  // Data hasil hitungan dari backup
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

    // Cek apakah user sudah login
    if (!window._fb || !window._fb.auth) {
      throw new Error('Firebase belum ter-load! Tunggu beberapa detik lalu coba lagi.');
    }

    const user = window._fb.auth.currentUser;
    if (!user) {
      throw new Error('User belum login! Silakan login dulu.');
    }

    const token = await user.getIdToken();
    console.log('✅ Token auth berhasil diambil\n');

    // Fetch daftar asrama saat ini dari D1
    console.log('📖 Memuat data asrama dari D1...');
    const res = await fetch(`${API_BASE}/api/dormitories?includeInactive=true`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!res.ok) {
      throw new Error(`Gagal memuat asrama: HTTP ${res.status}`);
    }

    const json = await res.json();
    const dormitories = json.data || [];
    
    console.log(`✅ Ditemukan ${dormitories.length} asrama di D1\n`);

    // Update occupancy untuk setiap asrama
    console.log('🔄 Memulai update occupancy...\n');
    
    const updates = [];
    const errors = [];

    for (const target of occupancyData) {
      const matched = dormitories.find(d => 
        d.name.toLowerCase() === target.name.toLowerCase() ||
        d.name.toLowerCase().includes(target.name.toLowerCase())
      );

      if (!matched) {
        console.warn(`⚠️  Asrama "${target.name}" tidak ditemukan di D1`);
        errors.push({ name: target.name, reason: 'not_found' });
        continue;
      }

      console.log(`📊 ${matched.name}: ${matched.currentOccupancy || 0} → ${target.currentOccupancy}`);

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
