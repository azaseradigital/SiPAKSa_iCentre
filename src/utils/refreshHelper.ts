/**
 * Melakukan hard refresh untuk membersihkan cache browser dan Service Worker (jika ada).
 * Bermanfaat bagi pengguna (seperti orang tua santri) agar aplikasi selalu
 * mendapatkan file JS/CSS/HTML terbaru dari server.
 */
export async function hardRefresh() {
  // 1. Bersihkan Cache Storage API jika ada
  if ('caches' in window) {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map(key => caches.delete(key)));
    } catch (e) {
      console.error('Gagal menghapus Cache Storage:', e);
    }
  }

  // 2. Unregister Service Worker jika ada
  if ('serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        await registration.unregister();
      }
    } catch (e) {
      console.error('Gagal unregister Service Worker:', e);
    }
  }

  // 3. Clear session storage dan local storage tertentu (optional, but keep user logged in)
  // Kita tidak hapus localStorage agar user tidak ter-logout secara tiba-tiba, 
  // karena auth state Firebase disimpan di IndexedDB/localStorage.

  // 4. Hapus cache web app biasa dengan reload memakai parameter query time-buster
  const url = new URL(window.location.href);
  url.searchParams.set('v', Date.now().toString());
  window.location.href = url.toString();
}
