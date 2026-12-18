const fs = require('fs');
const path = require('path');

// 1. Load data utama (reverted_students_2025.json)
const targetPath = path.resolve(__dirname, '../reverted_students_2025.json');
const targetData = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
const targetList = Array.isArray(targetData) ? targetData : Object.values(targetData);

// 2. Load backup data sources
const backup1Path = path.resolve(__dirname, './backup_students_before_hijrah_purge_20260924.json');
const backup2Path = path.resolve(__dirname, './backup_spmb_students_before_purge.json');

const b1 = JSON.parse(fs.readFileSync(backup1Path, 'utf8'));
const list1 = Array.isArray(b1) ? b1 : (b1.data || []);

const b2 = JSON.parse(fs.readFileSync(backup2Path, 'utf8'));
const list2 = Array.isArray(b2) ? b2 : (b2.data || []);

function cleanName(n) {
  return (n || '').toString().toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Build map from backups
const backupMap = new Map();

function addBackup(item, sourceName) {
  if (!item) return;
  const obj = item.data || item;
  const rawName = obj.nama || obj.nama_santri || '';
  const nameKey = cleanName(rawName);
  const nisKey = (obj.nis || '').toString().trim();

  const nik = (obj.nik || obj.NIK || '').toString().replace(/['\s]/g, '').trim();
  const nisn = (obj.nisn || obj.NISN || '').toString().replace(/['\s]/g, '').trim();

  const isValidNik = nik && nik !== '-' && nik !== '0' && nik !== "''" && !isNaN(nik) && nik.length >= 10;
  const isValidNisn = nisn && nisn !== '-' && nisn !== '0' && nisn !== "''" && !isNaN(nisn) && nisn.length >= 8;

  if (nameKey) {
    const existing = backupMap.get('name:' + nameKey) || {};
    if (isValidNik && (!existing.nik || existing.nik === '-')) existing.nik = nik;
    if (isValidNisn && (!existing.nisn || existing.nisn === '-')) existing.nisn = nisn;
    backupMap.set('name:' + nameKey, existing);
  }

  if (nisKey) {
    const existing = backupMap.get('nis:' + nisKey) || {};
    if (isValidNik && (!existing.nik || existing.nik === '-')) existing.nik = nik;
    if (isValidNisn && (!existing.nisn || existing.nisn === '-')) existing.nisn = nisn;
    backupMap.set('nis:' + nisKey, existing);
  }
}

list1.forEach(item => addBackup(item, 'backup_20260924'));
list2.forEach(item => addBackup(item, 'backup_spmb'));

// 3. Process restoration
let updatedNikCount = 0;
let updatedNisnCount = 0;
const sqlStatements = [];
const restoredLog = [];

targetList.forEach(s => {
  const nisKey = (s.nis || '').toString().trim();
  const nameKey = cleanName(s.nama);

  const match = (nisKey ? backupMap.get('nis:' + nisKey) : null) || backupMap.get('name:' + nameKey);

  if (!match) return;

  const currentNik = (s.nik || '').toString().trim();
  const currentNisn = (s.nisn || '').toString().trim();
  const isNikEmpty = !currentNik || currentNik === '-' || currentNik === '0';
  const isNisnEmpty = !currentNisn || currentNisn === '-' || currentNisn === '0';

  let fixedNik = false;
  let fixedNisn = false;

  if (isNikEmpty && match.nik) {
    s.nik = match.nik;
    updatedNikCount++;
    fixedNik = true;
  }

  if (isNisnEmpty && match.nisn) {
    s.nisn = match.nisn;
    updatedNisnCount++;
    fixedNisn = true;
  }

  if (match.nik || match.nisn) {
    const escapeSql = (val) => val ? `'${String(val).replace(/'/g, "''")}'` : 'NULL';
    let whereClause = `WHERE nama = ${escapeSql(s.nama)}`;
    if (s.id) whereClause = `WHERE id = ${escapeSql(s.id)}`;
    else if (s.nis) whereClause = `WHERE nis = ${escapeSql(s.nis)}`;

    const targetNik = s.nik || match.nik;
    const targetNisn = s.nisn || match.nisn;

    if (targetNik || targetNisn) {
      sqlStatements.push(
        `UPDATE students SET nik = ${escapeSql(targetNik)}, nisn = ${escapeSql(targetNisn)}, updatedAt = '${new Date().toISOString()}' ${whereClause};`
      );

      if (fixedNik || fixedNisn) {
        restoredLog.push({
          nama: s.nama,
          kelas: s.kelas,
          nikBaru: s.nik || '-',
          nisnBaru: s.nisn || '-'
        });
      }
    }
  }
});

// Write updated JSON back to reverted_students_2025.json
fs.writeFileSync(targetPath, JSON.stringify(targetList, null, 2), 'utf8');

// Write SQL script for D1 / DB
const sqlPath = path.resolve(__dirname, '../cloudflare-worker/scripts/update_missing_nik_nisn.sql');
fs.writeFileSync(sqlPath, sqlStatements.join('\n'), 'utf8');

console.log('\n=================================================');
console.log('--- HASIL SKRIP PEMULIHAN DATA SANTRI ---');
console.log('=================================================');
console.log(`Pemulihan NIK Kosong  : ${updatedNikCount} santri`);
console.log(`Pemulihan NISN Kosong : ${updatedNisnCount} santri`);
console.log(`File JSON lokal       : ${targetPath}`);
console.log(`File SQL untuk D1     : ${sqlPath}`);
