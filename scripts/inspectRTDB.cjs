const { initializeApp } = require('firebase/app');
const { getDatabase, ref, get } = require('firebase/database');

const firebaseConfig = {
  apiKey: "AIzaSyAlJ-om8j_KBErCvfk5sS8dnD5YyJCKUxs",
  authDomain: "sipaksa-icentre-874ee.firebaseapp.com",
  databaseURL: "https://sipaksa-icentre-874ee-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "sipaksa-icentre-874ee",
  storageBucket: "sipaksa-icentre-874ee.firebasestorage.app",
  messagingSenderId: "675389195919",
  appId: "1:675389195919:web:696a27e4c85bd8ef0d12fa"
};

async function checkRTDB() {
  const app = initializeApp(firebaseConfig);
  const rtdb = getDatabase(app);

  console.log('Membaca root RTDB...');
  const rootSnap = await get(ref(rtdb));
  if (!rootSnap.exists()) {
    console.log('RTDB Kosong!');
    return;
  }

  const val = rootSnap.val();
  console.log('=== DAFTAR NODE DI FIREBASE RTDB ===');
  for (const [key, data] of Object.entries(val)) {
    const count = typeof data === 'object' && data !== null ? Object.keys(data).length : typeof data;
    console.log(`- ${key}: ${count} record`);
  }
}

checkRTDB().catch(console.error);
