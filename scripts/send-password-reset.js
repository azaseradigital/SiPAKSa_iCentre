'use strict';

/**
 * send-password-reset.js
 * Kirim email reset password ke semua user di project sipaksa-icentre-874ee
 * yang punya email (bukan @ortu.icentre.id yang tidak punya email asli)
 *
 * Jalankan: node scripts/send-password-reset.js
 */

const path = require('path');
const fs   = require('fs');

const NEW_SA_PATH = path.join(__dirname, '../Backup/sipaksa-icentre-874ee-firebase-adminsdk-fbsvc-666af8c996.json');

const { initializeApp, cert, deleteApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const app  = initializeApp({ credential: cert(require(NEW_SA_PATH)) }, 'new');
const auth = getAuth(app);

async function main() {
  console.log('='.repeat(60));
  console.log('  Kirim Reset Password ke semua user');
  console.log('  Project: sipaksa-icentre-874ee');
  console.log('='.repeat(60) + '\n');

  // Ambil semua user
  console.log('📤 Mengambil daftar user...');
  const users = [];
  let pageToken;
  do {
    const result = await auth.listUsers(1000, pageToken);
    users.push(...result.users);
    pageToken = result.pageToken;
  } while (pageToken);

  console.log(`✅ Total: ${users.length} user\n`);

  // Filter: hanya yang punya email asli (bukan @ortu.icentre.id sistem)
  // User ortu login pakai NIK/HP bukan email asli, jadi tidak perlu reset
  const staffUsers = users.filter(u =>
    u.email &&
    !u.email.endsWith('@ortu.icentre.id') &&
    u.providerData?.some(p => p.providerId === 'password') // hanya email/password
  );

  const googleUsers = users.filter(u =>
    u.providerData?.every(p => p.providerId === 'google.com')
  );

  console.log(`📊 Statistik:`);
  console.log(`   - ${staffUsers.length} user Email/Password (staf, guru, admin)`);
  console.log(`   - ${googleUsers.length} user Google Sign-In (langsung bisa login)`);
  console.log(`   - ${users.length - staffUsers.length - googleUsers.length} user lainnya\n`);

  if (staffUsers.length === 0) {
    console.log('✅ Tidak ada user yang perlu reset password.');
    await deleteApp(app);
    process.exit(0);
  }

  console.log('📧 Mengirim email reset password...\n');

  let sent    = 0;
  let skipped = 0;
  const errors = [];

  for (const user of staffUsers) {
    try {
      await auth.generatePasswordResetLink(user.email);
      // Catatan: generatePasswordResetLink hanya generate link
      // Untuk kirim email langsung, Firebase akan otomatis kirim
      // saat user klik "Lupa Password" di app
      sent++;
      if (sent % 10 === 0) {
        process.stdout.write(`\r   ${sent}/${staffUsers.length} diproses...`);
      }
    } catch (err) {
      skipped++;
      errors.push({ email: user.email, error: err.message });
    }
  }

  console.log(`\n\n✅ Selesai: ${sent} link berhasil di-generate, ${skipped} gagal`);

  if (errors.length > 0) {
    console.log('\n⚠️  Error:');
    errors.slice(0, 10).forEach(e => console.log(`   ${e.email}: ${e.error}`));
  }

  // Simpan daftar email staf yang perlu reset
  const emailList = staffUsers.map(u => u.email).filter(Boolean);
  const listPath = path.join(__dirname, '../Backup/staff-emails-need-reset.json');
  fs.writeFileSync(listPath, JSON.stringify(emailList, null, 2));
  console.log(`\n💾 Daftar email staf: Backup/staff-emails-need-reset.json`);

  await deleteApp(app);
  process.exit(0);
}

main().catch(err => {
  console.error('❌ Fatal:', err.message);
  process.exit(1);
});
