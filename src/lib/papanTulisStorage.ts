/** Penyimpanan papan tulis terakhir di perangkat (IndexedDB, tanpa server). */

const NAMA_DB = 'sipaksa-papan-tulis';
const NAMA_STORE = 'papan';
const KUNCI = 'terakhir';

const bukaDb = (): Promise<IDBDatabase | null> => new Promise(resolve => {
  if (typeof indexedDB === 'undefined') {
    resolve(null);
    return;
  }
  const permintaan = indexedDB.open(NAMA_DB, 1);
  permintaan.onupgradeneeded = () => {
    const db = permintaan.result;
    if (!db.objectStoreNames.contains(NAMA_STORE)) db.createObjectStore(NAMA_STORE);
  };
  permintaan.onsuccess = () => resolve(permintaan.result);
  permintaan.onerror = () => resolve(null);
});

/** JSON papan terakhir, atau null bila belum ada / browser tidak mendukung. */
export const muatPapanTersimpan = async (): Promise<string | null> => {
  const db = await bukaDb();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const permintaan = db.transaction(NAMA_STORE, 'readonly').objectStore(NAMA_STORE).get(KUNCI);
      permintaan.onsuccess = () => resolve(typeof permintaan.result === 'string' ? permintaan.result : null);
      permintaan.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

export const simpanPapanTersimpan = async (json: string): Promise<boolean> => {
  const db = await bukaDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(NAMA_STORE, 'readwrite');
      tx.objectStore(NAMA_STORE).put(json, KUNCI);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
};
