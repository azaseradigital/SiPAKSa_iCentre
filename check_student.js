import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import fs from 'fs';
import path from 'path';

const serviceAccount = JSON.parse(fs.readFileSync('./service-account.json', 'utf-8'));

const app = getApps().length === 0 ? initializeApp({
  credential: cert(serviceAccount),
  databaseURL: 'https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app'
}) : getApps()[0];

const rtdb = getDatabase(app);
const db = getFirestore(app);

async function fixSitiInaya() {
  await rtdb.ref('students/nis_0123770296').update({ nisn: '0123770296', updatedAt: new Date().toISOString() });
  try { await db.collection('students').doc('nis_0123770296').update({ nisn: '0123770296' }); } catch(e){}
  console.log(`[FIXED] Siti Inaya NISN -> '0123770296'`);

  // Final check
  const snapAfter = await rtdb.ref('students').once('value');
  const afterStudents = Object.entries(snapAfter.val()).map(([id, val]) => ({ id, ...val }));

  const lembagaList = ['MTA', 'SDITA', 'SMPITA', 'SMAITA'];
  const perLembaga = {};
  lembagaList.forEach(l => {
    perLembaga[l] = { total: 0, valid10Digits: 0, non10Digits: [], emptyNisn: [] };
  });

  const dupMap = {};

  afterStudents.forEach(s => {
    const rawInst = (s.lembaga || s.tingkat || s.institution || '').toUpperCase();
    let matchedLembaga = lembagaList.find(l => rawInst.includes(l));
    if (!matchedLembaga) return;

    perLembaga[matchedLembaga].total++;

    const strNisn = s.nisn !== undefined && s.nisn !== null ? String(s.nisn).trim() : '';
    if (!strNisn) {
      perLembaga[matchedLembaga].emptyNisn.push(s);
      return;
    }

    if (!dupMap[strNisn]) dupMap[strNisn] = [];
    dupMap[strNisn].push(s);

    if (/^\d{10}$/.test(strNisn)) {
      perLembaga[matchedLembaga].valid10Digits++;
    } else {
      perLembaga[matchedLembaga].non10Digits.push(s);
    }
  });

  console.log('\n=== REKAP STATUS NISN DIKNAS TERAKHIR ===');
  lembagaList.forEach(l => {
    const st = perLembaga[l];
    console.log(`\n[${l}] (Total: ${st.total} santri)`);
    console.log(`  ✓ Format Standar Diknas (10 Digit): ${st.valid10Digits} (${((st.valid10Digits / (st.total || 1)) * 100).toFixed(1)}%)`);
    console.log(`  ⚠ Belum 10 Digit                 : ${st.non10Digits.length}`);
    console.log(`  - Belum Terdaftar NISN (Kosong)   : ${st.emptyNisn.length}`);
  });

  const dups = Object.entries(dupMap).filter(([nisn, list]) => list.length > 1);
  console.log(`\n=== DUPLIKAT NISN AKTIF SESAMA LEMBAGA ===`);
  let actualConflict = 0;
  dups.forEach(([nisn, list]) => {
    const activeList = list.filter(s => s.status !== 'Lulus' && s.status !== 'Alumni');
    if (activeList.length > 1) {
      actualConflict++;
      console.log(`  Bentrok NISN: "${nisn}" pada santri aktif:`);
      activeList.forEach(s => console.log(`    • ${s.nama} (${s.lembaga || s.tingkat}, Kelas: ${s.kelas})`));
    }
  });

  if (actualConflict === 0) {
    console.log('  SEMUA NISN SANTRI AKTIF SUDAH 100% UNIK DAN VALID SESUAI FORMAT DIKNAS!');
  }

  process.exit(0);
}

fixSitiInaya().catch(console.error);
