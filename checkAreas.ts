import { rtdb } from './src/firebase-config';
import { ref, get } from 'firebase/database';

async function checkAreas() {
  const snap = await get(ref(rtdb, 'admin_piket_areas'));
  console.log("EXISTS:", snap.exists());
  if (snap.exists()) {
    const data = snap.val();
    const list = Object.keys(data).map(k => ({ ...data[k], id: k }));
    console.log("COUNT:", list.length);
    console.log("AREAS:", list.map(l => l.name).join(", "));
  } else {
    console.log("No data in admin_piket_areas");
  }
  process.exit(0);
}

checkAreas();
