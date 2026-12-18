// ═══════════════════════════════════════════════════════
// firebase.js — Konfigurasi & fungsi Firebase
// Ganti nilai di firebaseConfig dengan milik Anda
// dari: Firebase Console → Project Settings → Your Apps
// ═══════════════════════════════════════════════════════

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
    from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { getFirestore, doc, getDoc, setDoc, updateDoc, arrayUnion, arrayRemove, serverTimestamp }
    from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// ── Konfigurasi — ISI DENGAN MILIK ANDA ──────────────────
const firebaseConfig = {
    apiKey:            "YOUR_API_KEY",
    authDomain:        "YOUR_AUTH_DOMAIN",
    projectId:         "YOUR_PROJECT_ID",
    storageBucket:     "YOUR_STORAGE_BUCKET",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId:             "YOUR_APP_ID"
};
// ─────────────────────────────────────────────────────────

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

// ── Auth ──────────────────────────────────────────────────

// Login dengan Google
export async function loginWithGoogle() {
    const provider = new GoogleAuthProvider();
    try {
        const result = await signInWithPopup(auth, provider);
        await _ensureUserDoc(result.user);
        return result.user;
    } catch (e) {
        console.error('Login error:', e);
        throw e;
    }
}

// Logout
export async function logout() {
    await signOut(auth);
}

// Pantau status login
export function onAuthChange(callback) {
    return onAuthStateChanged(auth, callback);
}

// Buat dokumen user jika belum ada
async function _ensureUserDoc(user) {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
        await setDoc(ref, {
            name:         user.displayName || '',
            email:        user.email || '',
            photoURL:     user.photoURL || '',
            registeredAt: serverTimestamp(),
            bookmarks:    [],
            lastRead:     null,
            settings:     {}
        });
    }
}

// ── Bookmark ──────────────────────────────────────────────

// Tambah bookmark
export async function addBookmark(verseKey) {
    const user = auth.currentUser;
    if (!user) return _localAddBookmark(verseKey);
    const ref = doc(db, 'users', user.uid);
    await updateDoc(ref, {
        bookmarks: arrayUnion({ verseKey, timestamp: new Date().toISOString() })
    });
    _localAddBookmark(verseKey); // sync lokal juga
}

// Hapus bookmark
export async function removeBookmark(verseKey) {
    const user = auth.currentUser;
    if (!user) return _localRemoveBookmark(verseKey);
    // Firestore arrayRemove butuh object exact — ambil dulu lalu filter
    const ref  = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
        const bookmarks = (snap.data().bookmarks || []).filter(b => b.verseKey !== verseKey);
        await updateDoc(ref, { bookmarks });
    }
    _localRemoveBookmark(verseKey);
}

// Ambil semua bookmark
export async function getBookmarks() {
    const user = auth.currentUser;
    if (!user) return _localGetBookmarks();
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (snap.exists()) {
        const bm = snap.data().bookmarks || [];
        // Sync ke localStorage
        localStorage.setItem('bookmarks', JSON.stringify(bm));
        return bm;
    }
    return [];
}

// ── Last Read ─────────────────────────────────────────────

export async function saveLastRead(data) {
    const user = auth.currentUser;
    if (!user) return;
    const ref = doc(db, 'users', user.uid);
    await updateDoc(ref, { lastRead: { ...data, timestamp: new Date().toISOString() } });
}

export async function getLastRead() {
    const user = auth.currentUser;
    if (!user) return JSON.parse(localStorage.getItem('lastRead') || 'null');
    const snap = await getDoc(doc(db, 'users', user.uid));
    return snap.exists() ? snap.data().lastRead : null;
}

// ── Settings ──────────────────────────────────────────────

export async function saveSettingsToCloud(settings) {
    const user = auth.currentUser;
    if (!user) return;
    await updateDoc(doc(db, 'users', user.uid), { settings });
}

export async function loadSettingsFromCloud() {
    const user = auth.currentUser;
    if (!user) return null;
    const snap = await getDoc(doc(db, 'users', user.uid));
    return snap.exists() ? snap.data().settings : null;
}

// ── Sync: cloud → localStorage saat login ────────────────

export async function syncFromCloud() {
    const user = auth.currentUser;
    if (!user) return;
    try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (!snap.exists()) return;
        const data = snap.data();

        // Sync bookmarks
        if (data.bookmarks?.length) {
            localStorage.setItem('bookmarks', JSON.stringify(data.bookmarks));
        }

        // Sync lastRead
        if (data.lastRead) {
            localStorage.setItem('lastRead', JSON.stringify(data.lastRead));
        }

        // Sync settings
        if (data.settings && Object.keys(data.settings).length > 0) {
            const current = JSON.parse(localStorage.getItem('mushafSettings') || '{}');
            localStorage.setItem('mushafSettings', JSON.stringify({ ...current, ...data.settings }));
        }

        console.log('Sync dari cloud selesai');
    } catch (e) {
        console.error('Sync error:', e);
    }
}

// ── Sync: localStorage → cloud saat login ────────────────

export async function syncToCloud() {
    const user = auth.currentUser;
    if (!user) return;
    try {
        const bookmarks = JSON.parse(localStorage.getItem('bookmarks') || '[]');
        const lastRead  = JSON.parse(localStorage.getItem('lastRead') || 'null');
        const settings  = JSON.parse(localStorage.getItem('mushafSettings') || '{}');

        const ref = doc(db, 'users', user.uid);
        const update = {};
        if (bookmarks.length) update.bookmarks = bookmarks;
        if (lastRead)         update.lastRead   = lastRead;
        if (Object.keys(settings).length) update.settings = settings;

        if (Object.keys(update).length) await updateDoc(ref, update);
        console.log('Sync ke cloud selesai');
    } catch (e) {
        console.error('Sync to cloud error:', e);
    }
}

// ── Helper lokal ──────────────────────────────────────────

function _localGetBookmarks() {
    return JSON.parse(localStorage.getItem('bookmarks') || '[]');
}

function _localAddBookmark(verseKey) {
    const bm = _localGetBookmarks();
    if (!bm.find(b => b.verseKey === verseKey)) {
        bm.push({ verseKey, timestamp: new Date().toISOString() });
        localStorage.setItem('bookmarks', JSON.stringify(bm));
    }
}

function _localRemoveBookmark(verseKey) {
    const bm = _localGetBookmarks().filter(b => b.verseKey !== verseKey);
    localStorage.setItem('bookmarks', JSON.stringify(bm));
}

// Export instance untuk dipakai langsung
export { auth, db };
