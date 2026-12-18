const fs = require('fs');
let data = fs.readFileSync('C:/Users/Asus/.gemini/antigravity/brain/8cbea41e-8963-4afd-bd24-de7b9e2bcf2b/scratch/students.json', 'utf16le');
if (data.charCodeAt(0) === 0xFEFF) { data = data.slice(1); }
const students = JSON.parse(data);
let countAktif = 0;
let countAll = 0;
for (const key in students) {
  const s = students[key];
  if (s && s.dormitory && s.dormitory.trim().toLowerCase() === 'sa\'id') {
    countAll++;
    const st = (s.status || 'Aktif').toLowerCase().trim();
    if (st === 'aktif') {
      console.log(s.nama, '| Dorm:', s.dormitory, '| Tingkat:', s.tingkat, '| status:', s.status);
      countAktif++;
    }
  }
}
console.log('Total Sa id:', countAll, 'Total Aktif Sa id:', countAktif);
