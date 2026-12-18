/**
 * Script untuk restore draft nilai diniyah dari Firebase RTDB backup ke Cloudflare D1
 * 
 * Usage:
 * node scripts/restore-draft-from-firebase-backup.js
 * 
 * Environment variables required:
 * - CLOUDFLARE_API_TOKEN
 * - CLOUDFLARE_ACCOUNT_ID
 * - CLOUDFLARE_D1_DATABASE_ID
 */

const fs = require('fs');
const path = require('path');

// Configuration
const BACKUP_FILE = path.join(__dirname, '..', 'rtdb-export-2026-09-23T08-55-26-470Z', '__RTDB_FULL_EXPORT__.json');
const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';

// Filter untuk draft yang ingin di-restore
const FILTER = {
  tingkat: 'SMPITA',
  kelas: '7A',
  mapel: 'adab_akhlaq_penuntut_ilmu',
  sem: 'ganjil',
  ta: '2024/2025' // TA asli dari backup
};

// Target TA baru (opsional - set null jika ingin keep TA asli)
const TARGET_TA = '2026/2027'; // Migrasi dari 2024/2025 ke 2026/2027

async function loadBackup() {
  console.log('📦 Loading backup file...');
  const rawData = fs.readFileSync(BACKUP_FILE, 'utf-8');
  const data = JSON.parse(rawData);
  
  // Try different TA formats
  const taKeys = Object.keys(data.nilai_diniyah || {});
  console.log('Available TA keys:', taKeys);
  
  let draft = null;
  let foundTa = null;
  
  // Search through all TA keys
  for (const taKey of taKeys) {
    const semData = data.nilai_diniyah[taKey]?.[FILTER.sem];
    if (semData) {
      const tingkatData = semData[FILTER.tingkat];
      if (tingkatData) {
        const kelasData = tingkatData[FILTER.kelas];
        if (kelasData) {
          const mapelData = kelasData[FILTER.mapel];
          if (mapelData?.draft) {
            draft = mapelData.draft;
            foundTa = taKey;
            break;
          }
        }
      }
    }
  }
  
  if (!draft) {
    console.error('❌ Draft not found in backup!');
    console.log('Searched for:', FILTER);
    console.log('Available structure:', JSON.stringify(taKeys));
    
    // Try to find similar drafts
    console.log('\n🔍 Searching for any SMPITA 7A drafts...');
    for (const taKey of taKeys) {
      const taData = data.nilai_diniyah[taKey];
      if (taData?.ganjil?.SMPITA?.['7A']) {
        console.log(`  Found SMPITA 7A in TA ${taKey}:`);
        console.log('  Mapels:', Object.keys(taData.ganjil.SMPITA['7A']));
      }
    }
    
    return null;
  }
  
  console.log('✅ Draft loaded from backup');
  console.log('  Found in TA:', foundTa);
  console.log('  Meta:', draft.meta);
  console.log('  State length:', draft.state.length);
  console.log('  Submitted:', draft.submitted);
  console.log('  Timestamp:', draft.ts);
  
  return draft;
}

async function uploadDraftToCloudflare(draft) {
  console.log('\n🚀 Uploading draft to Cloudflare D1...');
  
  // Modify TA if needed
  const meta = TARGET_TA ? { ...draft.meta, ta: TARGET_TA } : draft.meta;
  const ts = new Date().toISOString();
  
  const payload = {
    meta,
    state: draft.state,
    type: 'draft',
    submitted: false,
    ts
  };
  
  console.log('  Payload meta:', meta);
  console.log('  Payload ts:', ts);
  
  try {
    const response = await fetch(`${API_BASE}/api/diniyah/nilai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Note: You may need to add Authorization header if required
        // 'Authorization': `Bearer ${process.env.FIREBASE_ID_TOKEN}`
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
    });
    
    const result = await response.json();
    
    if (!response.ok || result.ok === false) {
      throw new Error(result.error || result.message || `HTTP ${response.status}`);
    }
    
    console.log('✅ Draft successfully uploaded to Cloudflare D1!');
    console.log('  Response:', result);
    
    return true;
  } catch (error) {
    console.error('❌ Failed to upload draft:', error.message);
    console.log('\n💡 Tip: You may need to login first and provide ID token');
    return false;
  }
}

async function verifyDraft(meta) {
  console.log('\n🔍 Verifying draft in Cloudflare D1...');
  
  try {
    const qs = `?tahun_ajaran=${encodeURIComponent(meta.ta)}&semester=${encodeURIComponent(meta.sem)}&tingkat=${encodeURIComponent(meta.tingkat)}&kelas=${encodeURIComponent(meta.kelas)}&mapel=${encodeURIComponent(meta.mapel)}&type=draft`;
    const response = await fetch(`${API_BASE}/api/diniyah/nilai${qs}`, {
      signal: AbortSignal.timeout(5000)
    });
    
    const result = await response.json();
    
    if (result.ok && Array.isArray(result.data) && result.data.length > 0) {
      console.log('✅ Draft verified in Cloudflare D1!');
      console.log('  Found:', result.data.length, 'record(s)');
      console.log('  Updated at:', result.data[0].updated_at);
      return true;
    } else {
      console.log('️  Draft not found in Cloudflare D1');
      return false;
    }
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
    return false;
  }
}

async function main() {
  console.log('═══════════════════════════════════════');
  console.log('  RESTORE DRAFT FROM FIREBASE BACKUP');
  console.log('═══════════════════════════════════════\n');
  
  // Step 1: Load draft from backup
  const draft = await loadBackup();
  if (!draft) {
    process.exit(1);
  }
  
  // Step 2: Upload to Cloudflare D1
  const success = await uploadDraftToCloudflare(draft);
  if (!success) {
    console.log('\n⚠️  Upload failed. You can still access draft from localStorage.');
    console.log('   Or try again after logging in.');
    process.exit(1);
  }
  
  // Step 3: Verify
  const meta = TARGET_TA ? { ...draft.meta, ta: TARGET_TA } : draft.meta;
  await verifyDraft(meta);
  
  console.log('\n═══════════════════════════════════════');
  console.log('  RESTORE COMPLETED');
  console.log('═══════════════════════════════════════');
  console.log('\n📋 Next steps:');
  console.log('1. Open https://icentresmart.my.id/nilai-diniyah/input_nilai_diniyah.html');
  console.log(`2. Select: ${meta.tingkat} / ${meta.kelas} / ${meta.mapel} / ${meta.sem} / ${meta.ta}`);
  console.log('3. Draft should appear automatically');
  console.log('4. Click "Cek Data Server" to verify');
}

main().catch(error => {
  console.error('\n Fatal error:', error);
  process.exit(1);
});
