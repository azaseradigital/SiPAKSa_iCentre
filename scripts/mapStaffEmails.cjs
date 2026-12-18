/**
 * mapStaffEmails.cjs
 * 
 * Tool Pemetaan dan Pembaruan Massal Email Pegawai / PTK
 * 
 * Penggunaan:
 * 1. Menampilkan daftar pegawai yang masih menggunakan email dummy:
 *    node scripts/mapStaffEmails.cjs --list-dummy
 * 
 * 2. Meng-update email dari file Excel / JSON (format: [{ nama: "...", email: "..." }]):
 *    node scripts/mapStaffEmails.cjs --import=file_email_pegawai.xlsx
 */

const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');
const { initializeApp, cert } = require('firebase-admin/app');
const { getDatabase } = require('firebase-admin/database');
const { getFirestore } = require('firebase-admin/firestore');

let adminDb = null;
let adminFirestore = null;

try {
  const sa = require('../service-account.json');
  const app = initializeApp({
    credential: cert(sa),
    databaseURL: 'https://app-pelanggaranicete-default-rtdb.asia-southeast1.firebasedatabase.app'
  });
  adminDb = getDatabase(app);
  adminFirestore = getFirestore(app);
} catch (e) {
  console.warn('⚠️ Warning: service-account.json tidak ditemukan / error. Koneksi Firebase dilewati.');
}

function cleanName(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|guru|pembimbing|kh|kyai|nyai|dr|drs|prof|syaikh|syekh)[\s\u00A0.]+/i, '')
    .replace(/[,.]?\s*\b(s|a|m|dr|drs|prof|lc)\s*\.\s*[a-z0-9.]+/gi, '')
    .replace(/[,.]?\s*\b(s\.pd|s\.kom|a\.md|s\.pdi|s\.ag|s\.si|s\.h|s\.sos|s\.t|m\.pd|s\.e|s\.m|lc)\b/gi, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isDummyEmail(email) {
  if (!email) return true;
  const e = email.toLowerCase().trim();
  return e.endsWith('@icentre.id') || e.endsWith('@ict.com') || e.endsWith('@ict.id') || e.endsWith('@ortu.icentre.id');
}

async function listDummyStaff() {
  console.log('\n======================================================');
  console.log('--- DAFTAR PEGAWAI / PTK DENGAN EMAIL DUMMY SYSTEM ---');
  console.log('======================================================\n');

  if (!adminFirestore) {
    console.error('❌ Service Account Firebase tidak tersedia.');
    return;
  }

  const snap = await adminFirestore.collection('authorizedStaff').get();
  const dummyList = [];

  snap.docs.forEach(doc => {
    const data = doc.data();
    if (isDummyEmail(data.email)) {
      dummyList.push({
        id: doc.id,
        nama: data.name || data.nama || doc.id,
        email: data.email || '(Kosong)',
        niy: data.niy || data.nip || '-',
        lembaga: data.institution || data.lembaga || '-',
        jabatan: data.position || data.role || '-'
      });
    }
  });

  console.log(`Total Pegawai di Database : ${snap.docs.length}`);
  console.log(`Pegawai Ber-email Dummy   : ${dummyList.length} (${((dummyList.length/snap.docs.length)*100).toFixed(1)}%)\n`);

  if (dummyList.length > 0) {
    console.table(dummyList);
    console.log('\n💡 PETUNJUK UPDATE MASSAL:');
    console.log('1. Buat file Excel dengan kolom: "Nama" dan "Email" (misal: email_pegawai.xlsx)');
    console.log('2. Jalankan perintah: node scripts/mapStaffEmails.cjs --import=email_pegawai.xlsx');
  } else {
    console.log('🎉 Seluruh pegawai sudah memiliki email resmi (tidak ada email dummy)!');
  }
}

async function importStaffEmails(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File ${filePath} tidak ditemukan.`);
    return;
  }

  let rows = [];
  if (filePath.endsWith('.xlsx') || filePath.endsWith('.xls')) {
    const wb = xlsx.readFile(filePath);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    rows = xlsx.utils.sheet_to_json(sheet);
  } else if (filePath.endsWith('.json')) {
    rows = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }

  console.log(`\nMembaca ${rows.length} baris data dari file ${filePath}...`);

  if (!adminFirestore) {
    console.error('❌ Service Account Firebase tidak tersedia.');
    return;
  }

  const snap = await adminFirestore.collection('authorizedStaff').get();
  const dbStaff = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

  const nameMap = new Map();
  dbStaff.forEach(s => {
    const c = cleanName(s.name || s.nama);
    if (c) nameMap.set(c, s);
  });

  let successCount = 0;
  let skippedCount = 0;
  const updateLogs = [];

  for (const row of rows) {
    const inputName = row.Nama || row.nama || row.name || '';
    const inputEmail = (row.Email || row.email || '').toString().trim().toLowerCase();

    if (!inputName || !inputEmail || isDummyEmail(inputEmail)) {
      skippedCount++;
      continue;
    }

    const cInput = cleanName(inputName);
    const match = nameMap.get(cInput);

    if (match) {
      // Update di Firestore
      await adminFirestore.collection('authorizedStaff').doc(match.id).update({
        email: inputEmail,
        updatedAt: new Date().toISOString()
      });

      // Update di RTDB jika ada
      if (adminDb) {
        try {
          await adminDb.ref(`authorizedStaff/${match.id}`).update({
            email: inputEmail,
            updatedAt: new Date().toISOString()
          });
        } catch (e) {}
      }

      successCount++;
      updateLogs.push({
        nama: match.name || inputName,
        emailLama: match.email || '-',
        emailBaru: inputEmail,
        status: '✅ Ter-update'
      });
    } else {
      skippedCount++;
    }
  }

  console.log('\n======================================================');
  console.log('--- HASIL PEMBARUAN MASSAL EMAIL PEGAWAI ---');
  console.log('======================================================');
  console.log(`Berhasil Di-update : ${successCount} pegawai`);
  console.log(`Dilewati / Tak Cocok: ${skippedCount} baris`);

  if (updateLogs.length > 0) {
    console.table(updateLogs);
  }
}

// CLI handler
const args = process.argv.slice(2);
const importArg = args.find(a => a.startsWith('--import='));

if (args.includes('--list-dummy')) {
  listDummyStaff().then(() => process.exit(0));
} else if (importArg) {
  const file = importArg.split('=')[1];
  importStaffEmails(file).then(() => process.exit(0));
} else {
  console.log('=== TOOL PEMETAAN EMAIL PEGAWAI / PTK SIPAKSA ===');
  console.log('Perintah yang tersedia:');
  console.log('1. node scripts/mapStaffEmails.cjs --list-dummy');
  console.log('   (Menampilkan daftar pegawai yang masih memakai email dummy @icentre.id/@ict.id)');
  console.log('2. node scripts/mapStaffEmails.cjs --import=nama_file.xlsx');
  console.log('   (Meng-update email pegawai secara massal dari file Excel)');
  process.exit(0);
}
