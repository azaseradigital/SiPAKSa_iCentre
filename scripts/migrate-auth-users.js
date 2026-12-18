/**
 * migrate-auth-users.js
 * Export semua user dari Firebase project lama (icentre-attauhid)
 * dan import ke project baru (sipaksa-icentre-874ee)
 *
 * Jalankan: node scripts/migrate-auth-users.js
 */

'use strict';

// ── Config ────────────────────────────────────────────────────────────────────
const path = require('path');
const fs   = require('fs');

const OLD_SA_PATH = path.join(__dirname, '../Backup/icentre-attauhid-firebase-adminsdk-fbsvc-8ef166086a.json');
const NEW_SA_PATH = path.join(__dirname, '../Backup/sipaksa-icentre-874ee-firebase-adminsdk-fbsvc-666af8c996.json');
const BATCH_SIZE  = 100;

// ── Cek file tersedia ─────────────────────────────────────────────────────────
if (!fs.existsSync(OLD_SA_PATH)) {
  console.error('❌ Service account lama tidak ditemukan:', OLD_SA_PATH);
  process.exit(1);
}
if (!fs.existsSync(NEW_SA_PATH)) {
  console.error('❌ Service account baru tidak ditemukan:', NEW_SA_PATH);
  process.exit(1);
}

// ── Init Firebase Admin ───────────────────────────────────────────────────────
const { initializeApp, cert, getApps, deleteApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

const oldApp = initializeApp({ credential: cert(require(OLD_SA_PATH)) }, 'old');
const newApp = initializeApp({ credential: cert(require(NEW_SA_PATH)) }, 'new');

const oldAuth = getAuth(oldApp);
const newAuth = getAuth(newApp);

// ── Export users dari project lama ───────────────────────────────────────────
async function exportAllUsers() {
  const users = [];
  let pageToken;

  console.log('📤 Mengexport user dari icentre-attauhid...');

  do {
    const result = await oldAuth.listUsers(1000, pageToken);
    users.push(...result.users);
    pageToken = result.pageToken;
    process.stdout.write(`\r   ${users.length} user ditemukan...`);
  } while (pageToken);

  console.log(`\n✅ Total: ${users.length} user`);
  return users;
}

// ── Import users ke project baru ─────────────────────────────────────────────
async function importUsers(users) {
  console.log('\n📥 Mengimport ke sipaksa-icentre-874ee...');

  const usersToImport = users.map(user => {
    const record = {
      uid: user.uid,
      email: user.email || undefined,
      emailVerified: user.emailVerified,
      displayName: user.displayName || undefined,
      photoURL: user.photoURL || undefined,
      phoneNumber: user.phoneNumber || undefined,
      disabled: user.disabled,
      metadata: {
        creationTime: user.metadata.creationTime,
        lastSignInTime: user.metadata.lastSignInTime,
      },
    };

    // Provider data (Google, dll)
    if (user.providerData && user.providerData.length > 0) {
      record.providerData = user.providerData;
    }

    // Custom claims
    if (user.customClaims && Object.keys(user.customClaims).length > 0) {
      record.customClaims = user.customClaims;
    }

    // Password hash (jika ada — untuk email/password accounts)
    if (user.passwordHash) {
      record.passwordHash = Buffer.from(user.passwordHash, 'base64');
    }
    if (user.passwordSalt) {
      record.passwordSalt = Buffer.from(user.passwordSalt, 'base64');
    }

    return record;
  });

  let successCount = 0;
  let failCount    = 0;
  const errors     = [];

  // Pisahkan: user tanpa password (Google, dll) vs user dengan password
  const noPassUsers   = usersToImport.filter(u => !u.passwordHash);
  const withPassUsers = usersToImport.filter(u =>  u.passwordHash);

  console.log(`   - ${noPassUsers.length} user Google/tanpa password`);
  console.log(`   - ${withPassUsers.length} user Email/Password`);

  // 1. Import user tanpa password (Google Sign-In, dll)
  if (noPassUsers.length > 0) {
    console.log('\n   Mengimport user Google/tanpa password...');
    for (let i = 0; i < noPassUsers.length; i += BATCH_SIZE) {
      const batch = noPassUsers.slice(i, i + BATCH_SIZE);
      try {
        const result = await newAuth.importUsers(batch);
        successCount += result.successCount;
        failCount    += result.failureCount;
        if (result.errors) {
          result.errors.forEach(err => errors.push({
            uid: batch[err.index]?.uid, email: batch[err.index]?.email,
            error: err.error.message,
          }));
        }
        process.stdout.write(`\r   ${successCount} berhasil...`);
      } catch (err) {
        console.error(`\n❌ Batch error index ${i}:`, err.message);
      }
    }
  }

  // 2. Import user dengan password — pakai SCRYPT (Firebase default)
  if (withPassUsers.length > 0) {
    console.log('\n\n   Mengimport user Email/Password...');
    for (let i = 0; i < withPassUsers.length; i += BATCH_SIZE) {
      const batch = withPassUsers.slice(i, i + BATCH_SIZE);
      try {
        const result = await newAuth.importUsers(batch, {
          hash: {
            algorithm: 'SCRYPT',
            key: Buffer.from('jxspr8Ki0RYycVU8zykbdLGjFQ3McFUH0uiiTvC8pVMXAn210wjLNmdZJzxUECKbm0QsEmYUSDzZvpjeJ9WmXA==', 'base64'),
            saltSeparator: Buffer.from('Bw==', 'base64'),
            rounds: 8,
            memoryCost: 14,
          },
        });
        successCount += result.successCount;
        failCount    += result.failureCount;
        if (result.errors) {
          result.errors.forEach(err => errors.push({
            uid: batch[err.index]?.uid, email: batch[err.index]?.email,
            error: err.error.message,
          }));
        }
        process.stdout.write(`\r   ${successCount} berhasil...`);
      } catch (err) {
        console.error(`\n❌ Batch error index ${i}:`, err.message);
      }
    }
  }

  console.log(`\n✅ Import selesai: ${successCount} berhasil, ${failCount} gagal`);

  if (errors.length > 0) {
    console.log('\n⚠️  Error detail (max 20):');
    errors.slice(0, 20).forEach(e =>
      console.log(`   ${e.email || e.uid}: ${e.error}`)
    );
    if (errors.length > 20) {
      console.log(`   ... dan ${errors.length - 20} error lainnya`);
    }

    // Simpan error log
    const errPath = path.join(__dirname, '../Backup/auth-migration-errors.json');
    fs.writeFileSync(errPath, JSON.stringify(errors, null, 2));
    console.log(`\n💾 Error log: Backup/auth-migration-errors.json`);
  }

  return { successCount, failCount, errors };
}

// ── Simpan backup list user ───────────────────────────────────────────────────
function saveUserList(users) {
  const exportPath = path.join(__dirname, '../Backup/auth-users-export.json');
  const data = users.map(u => ({
    uid:          u.uid,
    email:        u.email,
    displayName:  u.displayName,
    disabled:     u.disabled,
    emailVerified: u.emailVerified,
    providers:    u.providerData?.map(p => p.providerId),
    createdAt:    u.metadata.creationTime,
    lastSignIn:   u.metadata.lastSignInTime,
    customClaims: u.customClaims,
  }));

  fs.writeFileSync(exportPath, JSON.stringify(data, null, 2));
  console.log(`\n💾 Backup disimpan: Backup/auth-users-export.json (${users.length} user)`);
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('='.repeat(60));
  console.log('  Migrasi Firebase Auth Users');
  console.log('  icentre-attauhid → sipaksa-icentre-874ee');
  console.log('='.repeat(60) + '\n');

  try {
    const users = await exportAllUsers();
    saveUserList(users);
    const result = await importUsers(users);

    console.log('\n' + '='.repeat(60));
    console.log('  SELESAI');
    console.log(`  ✅ Berhasil : ${result.successCount} user`);
    console.log(`  ❌ Gagal    : ${result.failCount} user`);
    console.log('='.repeat(60));
    console.log('\n⚠️  CATATAN:');
    console.log('   - User Google Sign-In → langsung bisa login di project baru');
    console.log('   - User Email/Password → perlu reset password (password hash tidak kompatibel)');

  } catch (err) {
    console.error('\n❌ Fatal error:', err.message);
    console.error(err.stack);
    process.exit(1);
  }

  // Cleanup
  await deleteApp(oldApp);
  await deleteApp(newApp);
  process.exit(0);
}

main();
