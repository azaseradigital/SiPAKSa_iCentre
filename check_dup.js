const { initializeApp } = require('firebase/app');
const { getDatabase, ref, get } = require('firebase/database');

const app = initializeApp({
  databaseURL: 'https://icentre-attauhid-default-rtdb.asia-southeast1.firebasedatabase.app/'
});
const db = getDatabase(app);

get(ref(db, 'students')).then(snap => {
  const data = snap.val();
  for (let key in data) {
    if (data[key] && data[key].nik === '1971011309120001') {
      console.log('FOUND:', key, data[key].nama, 'NIS:', data[key].nis, 'NISN:', data[key].nisn, 'Kelas:', data[key].kelas);
    }
  }
  process.exit(0);
});
