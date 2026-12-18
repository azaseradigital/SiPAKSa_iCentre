import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getDatabase } from "firebase/database";
import { getStorage } from "firebase/storage";

// Tentukan authDomain yang adaptif sesuai domain aktif
const getAuthDomain = (): string => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    // Jika diakses via *.pages.dev atau localhost, gunakan firebaseapp.com bawaan
    if (host.includes('localhost') || host.includes('127.0.0.1') || host.endsWith('pages.dev')) {
      return 'sipaksa-icentre-874ee.firebaseapp.com';
    }
  }
  return 'icentresmart.my.id';
};

// Konfigurasi Firebase — project: sipaksa-icentre-874ee
export const firebaseConfig = {
  apiKey: "AIzaSyAlJ-om8j_KBErCvfk5sS8dnD5YyJCKUxs",
  authDomain: getAuthDomain(),
  databaseURL: "https://sipaksa-icentre-874ee-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "sipaksa-icentre-874ee",
  storageBucket: "sipaksa-icentre-874ee.firebasestorage.app",
  messagingSenderId: "675389195919",
  appId: "1:675389195919:web:696a27e4c85bd8ef0d12fa"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Provider Google Sign-In
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Inisialisasi Firestore
export const db = getFirestore(app);
export const firestore = db;

// Inisialisasi Realtime Database — sipaksa-icentre-874ee (project baru, bersih)
export const rtdb = getDatabase(app);

// Inisialisasi Storage
export const storage = getStorage(app);