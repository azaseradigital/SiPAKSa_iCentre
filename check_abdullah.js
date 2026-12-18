import { initializeApp } from 'firebase/app';
import { getDatabase, ref, get } from 'firebase/database';
import fs from 'fs';

const envConfig = fs.readFileSync('.env', 'utf-8');
const envLines = envConfig.split('\n');
const envVars = {};
envLines.forEach(line => {
  const [key, value] = line.split('=');
  if (key && value) {
    envVars[key.trim()] = value.trim().replace(/^"|"$/g, '');
  }
});

const firebaseConfig = {
  apiKey: envVars['VITE_FIREBASE_API_KEY'],
  authDomain: envVars['VITE_FIREBASE_AUTH_DOMAIN'],
  projectId: envVars['VITE_FIREBASE_PROJECT_ID'],
  storageBucket: envVars['VITE_FIREBASE_STORAGE_BUCKET'],
  databaseURL: envVars['VITE_FIREBASE_DATABASE_URL'],
};

const app = initializeApp(firebaseConfig);
const rtdb = getDatabase(app);

async function checkAbdullah() {
  const targetName = 'Abdullah Muhammad Roestam'.toLowerCase();
  
  const snapshot = await get(ref(rtdb, 'students'));
  if (snapshot.exists()) {
    const data = snapshot.val();
    const students = Object.values(data);
    const found = students.find(s => s.nama && s.nama.toLowerCase().includes(targetName));
    
    if (found) {
      console.log('STUDENT FOUND:', JSON.stringify(found, null, 2));
      const activeCode = found.nik || found.nis || found.nisn || found.id; // This logic matches BulkQrGenerator!
      console.log('ACTIVE CODE (used in QR):', activeCode);
    } else {
      console.log('NOT FOUND!');
    }
  }
  process.exit(0);
}

checkAbdullah();
