const fs = require('fs');
let data = fs.readFileSync('C:/Users/Asus/.gemini/antigravity/brain/8cbea41e-8963-4afd-bd24-de7b9e2bcf2b/scratch/students.json', 'utf16le');
if (data.charCodeAt(0) === 0xFEFF) {
  data = data.slice(1);
}
const students = JSON.parse(data);
let countDorm = 0;
let countHal = 0;
for (const key in students) {
  const s = students[key];
  if (s && s.dormitory && s.dormitory.toLowerCase().includes('id')) {
    const hasCode = s.nik || s.nis || s.nisn;
    console.log('DORM:', s.nama, '| Dorm:', s.dormitory, '| Tingkat:', s.tingkat, '| Code:', !!hasCode, '| status:', s.status);
    countDorm++;
  }
  if (s && s.namaHalaqah && s.namaHalaqah.toLowerCase().includes('id')) {
    const hasCode = s.nik || s.nis || s.nisn;
    console.log('HAL:', s.nama, '| Halaqah:', s.namaHalaqah, '| Tingkat:', s.tingkat, '| Code:', !!hasCode, '| status:', s.status);
    countHal++;
  }
}
console.log('Total Dorm Said:', countDorm, 'Total Halaqah Said:', countHal);
