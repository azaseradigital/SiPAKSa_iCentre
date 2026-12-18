const fs = require('fs');

function checkEmailsInFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const matches = content.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
    const domains = {};
    const sampleIctId = [];

    matches.forEach(email => {
      const lower = email.toLowerCase();
      const domain = lower.split('@')[1];
      domains[domain] = (domains[domain] || 0) + 1;
      if (domain === 'ict.id' || domain.includes('ict')) {
        if (sampleIctId.length < 5) sampleIctId.push(lower);
      }
    });

    console.log(`\n--- Domain Email pada ${filePath} ---`);
    console.log(`Total Email Ditemukan: ${matches.length}`);
    console.table(domains);
    if (sampleIctId.length > 0) {
      console.log('Sample email dengan domain ict/ict.id:');
      console.log(sampleIctId);
    }
  } catch (e) {
    console.error(e.message);
  }
}

checkEmailsInFile('./scratch/hijrah_pegawai_dump.json');
checkEmailsInFile('./scratch/hijrah_pendaftaran.json');
checkEmailsInFile('./scratch/hijrah_siswa.json');
checkEmailsInFile('./scripts/backup_students_before_hijrah_purge_20260924.json');
