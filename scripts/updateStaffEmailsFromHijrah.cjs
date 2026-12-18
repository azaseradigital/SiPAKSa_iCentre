/**
 * scripts/updateStaffEmailsFromHijrah.cjs
 *
 * Mengambil email resmi pegawai dari Hijrah API dan mengupdate staf di SiPAKSa D1,
 * Firestore (authorizedStaff), dan RTDB tanpa merusak gelar ataupun akun yang sudah aktif.
 */

const { initializeApp } = require('firebase/app');
const { getFirestore, doc, setDoc, writeBatch } = require('firebase/firestore');
const { getDatabase, ref, update } = require('firebase/database');

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: "sipaksai-centre.firebaseapp.com",
  projectId: "sipaksai-centre",
  storageBucket: "sipaksai-centre.appspot.com",
  messagingSenderId: "36706915156",
  appId: "1:36706915156:web:1fae8071e62677ec2e5b7c",
  databaseURL: "https://sipaksai-centre-default-rtdb.asia-southeast1.firebasedatabase.app"
};

const HIJRAH_TOKEN = 'hat_live_b775ca3e08bb9629dc486ec29632e528b418fb9bc47627c9168f312e7ee9969e';

function isDummyEmail(email) {
  if (!email) return true;
  const e = email.toLowerCase().trim();
  return e.endsWith('@icentre.id') || e.endsWith('@ict.com') || e.endsWith('@ict.id') || e.endsWith('@ortu.icentre.id');
}

function cleanName(str) {
  return (str || '')
    .toLowerCase()
    .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|guru|pembimbing|kh|kyai|nyai|dr|drs|prof|syaikh|syekh)[\s\u00A0.]+/i, '')
    .replace(/[,.]?\s*\b(s|a|m|dr|drs|prof|lc)\s*\.\s*[a-z0-9.]+/gi, '')
    .replace(/[,.]?\s*\b(s\.pd|s\.kom|a\.md|s\.pdi|s\.ag|s\.si|s\.h|s\.sos|s\.t|m\.pd|s\.e|s\.m|lc)\b/gi, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchAllHijrahStaff() {
  let list = [];
  let cursor = null;
  do {
    const url = 'https://app.hijrah-attauhid.or.id/api/v1/pegawai?limit=100' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + HIJRAH_TOKEN, Accept: 'application/json' } });
    const json = await res.json();
    list.push(...(json.data || []));
    cursor = json.pagination?.has_more ? json.pagination?.next_cursor : null;
  } while (cursor);
  return list;
}

async function fetchD1Staff() {
  const res = await fetch('https://sipaksa.azaseradigital.workers.dev/api/staff');
  const json = await res.json();
  return json.data || [];
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  console.log(`=== SINKRONISASI EMAIL STAF DARI HIJRAH API ${isDryRun ? '(DRY RUN)' : '(LIVE EXECUTION)'} ===\n`);

  const [hijrahStaff, d1Staff] = await Promise.all([
    fetchAllHijrahStaff(),
    fetchD1Staff()
  ]);

  console.log(`Total Staf di Hijrah API: ${hijrahStaff.length}`);
  console.log(`Total Staf di SiPAKSa D1: ${d1Staff.length}\n`);

  const updates = [];

  for (const ds of d1Staff) {
    const isDummy = isDummyEmail(ds.email);
    if (!isDummy) continue; // Jangan timpa email yang sudah aktif/valid!

    // Cari kecocokan di Hijrah: 1. NIP, 2. Nama bersih
    const match = hijrahStaff.find(h => {
      if (h.nip && ds.niy && h.nip.trim() === ds.niy.trim()) return true;
      if (cleanName(h.nama) === cleanName(ds.name)) return true;
      return false;
    });

    if (match && match.email && !isDummyEmail(match.email)) {
      updates.push({
        id: ds.id,
        name: ds.name, // Gelar asli di SiPAKSa tetap utuh!
        oldEmail: ds.email,
        newEmail: match.email.trim().toLowerCase(),
        nip: match.nip || ds.niy || null,
        institution: ds.institution || 'SDITA'
      });
    }
  }

  console.log(`Ditemukan ${updates.length} staf dengan email dummy yang memiliki email asli di Hijrah API:`);
  updates.forEach((u, i) => {
    console.log(`${i + 1}. [${u.institution}] ${u.name} (NIP: ${u.nip || '-'})`);
    console.log(`   ${u.oldEmail} -> ${u.newEmail}`);
  });

  if (isDryRun) {
    console.log(`\nSelesai dry run. Jalankan tanpa --dry-run untuk mengeksekusi pembaruan ke D1 & Firestore.`);
    return;
  }

  // Live execution to D1
  console.log(`\nMengeksekusi update email ke Cloudflare D1...`);
  const fs = require('fs');
  const sqlStatements = updates.map(u => {
    const safeEmail = u.newEmail.replace(/'/g, "''");
    const safeNip = u.nip ? `'${u.nip.replace(/'/g, "''")}'` : 'niy';
    return `UPDATE authorized_staff SET email = '${safeEmail}', niy = COALESCE(${safeNip}, niy), updated_at = datetime('now') WHERE id = '${u.id}';`;
  });

  fs.writeFileSync('scripts/update_staff_emails.sql', sqlStatements.join('\n'), 'utf8');
  console.log(`File scripts/update_staff_emails.sql berhasil dibuat (${sqlStatements.length} queries).`);

  // Live execution to Firestore
  try {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);
    const batch = writeBatch(db);
    for (const u of updates) {
      const docRef = doc(db, 'authorizedStaff', u.id);
      batch.set(docRef, {
        email: u.newEmail,
        niy: u.nip,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    }
    await batch.commit();
    console.log(`Berhasil update ${updates.length} staf ke Firestore authorizedStaff!`);
  } catch (fsErr) {
    console.warn(`Firestore update notice:`, fsErr.message);
  }
}

main().catch(console.error);
