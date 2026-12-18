/**
 * Script untuk restore draft SMPITA 7B dari Firebase backup ke Cloudflare D1
 * JALANKAN DI BROWSER CONSOLE (F12) di halaman input_nilai_diniyah.html
 *
 * Cara pakai:
 * 1. Buka https://icentresmart.my.id/nilai-diniyah/input_nilai_diniyah.html
 * 2. Login dengan akun Google
 * 3. Tekan F12 → tab Console
 * 4. Copy-paste seluruh script ini ke console
 * 5. Tekan Enter
 */

(async function restoreDraft7B() {
  console.log('═══════════════════════════════════════');
  console.log('  RESTORE DRAFT - SMPITA 7B');
  console.log('═══════════════════════════════════════\n');

  // Data draft SMPITA 7B dari Firebase backup
  const draftData = {
    meta: {
      kelas: '7B',
      mapel: 'adab_akhlaq_penuntut_ilmu',
      sem: 'ganjil',
      ta: '2026/2027', // Target TA baru
      tingkat: 'SMPITA'
    },
    state: [
      {"nrskk":"","nrth":"95","nruh":"96","pas":"","pts":""},
      {"nrskk":"","nrth":"","nruh":"","pas":"","pts":""},
      {"nrskk":"","nrth":"","nruh":"","pas":"","pts":""},
      {"nrskk":"","nrth":"","nruh":"","pas":"","pts":""},
      {"nrskk":"","nrth":"90","nruh":"","pas":"","pts":""},
      {"nrskk":"","nrth":"","nruh":"","pas":"","pts":""},
      {"nrskk":"","nrth":"","nruh":"","pas":"","pts":""},
      {"nrskk":"","nrth":"","nruh":"","pas":"","pts":""},
      {"nrskk":"","nrth":"95","nruh":"92","pas":"","pts":""},
      {"nrskk":"","nrth":"95","nruh":"","pas":"","pts":""},
      {"nrskk":"","nrth":"94","nruh":"96","pas":"","pts":""},
      {"nrskk":"","nrth":"90","nruh":"96","pas":"","pts":""},
      {"nrskk":"","nrth":"93","nruh":"96","pas":"","pts":""}
    ],
    submitted: false,
    ts: new Date().toISOString()
  };

  console.log(' Draft data prepared:');
  console.log('  Meta:', draftData.meta);
  console.log('  Santri count:', draftData.state.length);
  console.log('  Timestamp:', draftData.ts);

  // Check if user is logged in
  if (!window._fb) {
    console.error('❌ window._fb not available. Wait for page to load.');
    return;
  }

  // Upload to Cloudflare D1
  console.log('\n🚀 Uploading to Cloudflare D1...');

  try {
    const success = await window._fb.saveDraft(
      draftData.meta,
      draftData.state,
      draftData.ts
    );

    if (success) {
      console.log('✅ Draft successfully uploaded to Cloudflare D1!');

      // Verify
      console.log('\n🔍 Verifying draft...');
      const verify = await window._fb.loadDraft(draftData.meta);

      if (verify) {
        console.log('✅ Draft verified in server!');
        console.log('  Saved at:', verify.ts);
        console.log('  State count:', Object.keys(verify.state || {}).length);

        console.log('\n═══════════════════════════════════════');
        console.log('  RESTORE SUCCESSFUL!');
        console.log('═══════════════════════════════════════');
        console.log('\n📋 Next steps:');
        console.log('1. Refresh halaman ini');
        console.log('2. Pilih filter:');
        console.log('   - Tingkat: SMPITA');
        console.log('   - Kelas: 7B');
        console.log('   - Mapel: Adab Akhlak Penuntut Ilmu');
        console.log('   - Semester: Ganjil');
        console.log('   - TA: 2026/2027');
        console.log('3. Draft akan muncul otomatis!');
        console.log('4. Klik "Cek Data Server" untuk verifikasi');

        alert('✅ Draft 7B berhasil di-upload!\n\nSilakan refresh halaman dan pilih:\nSMPITA / 7B / Adab Akhlak / Ganjil / 2026/2027');
      } else {
        console.warn('⚠️ Upload succeeded but verification failed. Try refreshing page.');
      }
    } else {
      console.error('❌ Upload failed:', window._fb.lastErrorMessage);
    }
  } catch (error) {
    console.error('❌ Error during upload:', error);
  }
})();
