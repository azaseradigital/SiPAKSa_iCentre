const fs = require('fs');

const currentData = JSON.parse(fs.readFileSync('./reverted_students_2025.json', 'utf8'));
const backupData = JSON.parse(fs.readFileSync('./scripts/backup_students_before_hijrah_purge_20260924.json', 'utf8'));

const currentList = Array.isArray(currentData) ? currentData : Object.values(currentData);
const backupList = Array.isArray(backupData) ? backupData : (backupData.data || Object.values(backupData));

console.log(`Current data count: ${currentList.length}`);
console.log(`Backup (24 Sep 2026) data count: ${backupList.length}`);

// Map backup by clean name or ID
const backupByName = new Map();
const backupByNis = new Map();

backupList.forEach(s => {
  const name = (s.nama || s.nama_santri || '').trim().toLowerCase();
  const nis = (s.nis || '').trim();
  if (name) backupByName.set(name, s);
  if (nis) backupByNis.set(nis, s);
});

// Check santri in current data that lack NISN/NIK
let recoverableNisn = 0;
let recoverableNik = 0;
const recoverableSamples = [];

currentList.forEach(s => {
  const nik = (s.nik || '').trim();
  const nisn = (s.nisn || '').trim();
  const name = (s.nama || '').trim().toLowerCase();
  const nis = (s.nis || '').trim();

  const isNikKosong = !nik || nik === '-' || nik === '0';
  const isNisnKosong = !nisn || nisn === '-' || nisn === '0';

  if (isNikKosong || isNisnKosong) {
    const match = backupByNis.get(nis) || backupByName.get(name);
    if (match) {
      const backupNik = (match.nik || '').trim();
      const backupNisn = (match.nisn || '').trim();

      let canFixNik = isNikKosong && backupNik && backupNik !== '-' && backupNik !== '0';
      let canFixNisn = isNisnKosong && backupNisn && backupNisn !== '-' && backupNisn !== '0';

      if (canFixNik) recoverableNik++;
      if (canFixNisn) recoverableNisn++;

      if (canFixNik || canFixNisn) {
        if (recoverableSamples.length < 10) {
          recoverableSamples.push({
            nama: s.nama,
            kelas: s.kelas,
            currentNik: s.nik || '(Kosong)',
            currentNisn: s.nisn || '(Kosong)',
            foundNikInBackup: backupNik || '-',
            foundNisnInBackup: backupNisn || '-'
          });
        }
      }
    }
  }
});

console.log('\n--- TEMUAN PADA FILE BACKUP (24 Sep 2026) ---');
console.log(`Bisa memulihkan NIK yang kosong : ${recoverableNik} santri`);
console.log(`Bisa memulihkan NISN yang kosong: ${recoverableNisn} santri`);
console.log('\nSample data santri yang NIK/NISN-nya ADA di backup:');
console.table(recoverableSamples);
