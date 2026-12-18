/**
 * router.ts
 * Simple URL router untuk Cloudflare Worker
 * Pattern: /api/{resource}/{id?}/{action?}
 */

export interface RouteMatch {
  resource: string;       // 'sesi-ujian' | 'bank-soal' | 'health'
  id: string | null;
  action: string | null;  // 'restore' dll
}

/**
 * Parse URL path menjadi route parts.
 * Contoh:
 *   /api/sesi-ujian           → { resource: 'sesi-ujian', id: null,   action: null }
 *   /api/sesi-ujian/abc123    → { resource: 'sesi-ujian', id: 'abc123', action: null }
 *   /api/sesi-ujian/abc123/restore → { resource: 'sesi-ujian', id: 'abc123', action: 'restore' }
 *
 * Setiap segmen di-decode: id absensi/pelanggaran mengandung nama santri yang
 * berspasi ("2026-10-11_Pagi_Budi Santoso"). Tanpa decodeURIComponent, segmen
 * arrives sebagai `Budi%20Santoso` sehingga PATCH/DELETE mencari baris yang tidak
 * pernah ada -> 404 untuk semua edit/hapus record bernama spasi.
 */
function decodeSegment(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    // Persentase yang bukan escape valid (mis. nama "50% Hafalan") dipakai apa adanya.
    return s;
  }
}

export function parseRoute(url: URL): RouteMatch | null {
  const parts = url.pathname.replace(/^\/+|\/+$/g, '').split('/').map(decodeSegment);
  // parts[0] harus 'api'
  if (parts[0] !== 'api' || !parts[1]) return null;

  return {
    resource: parts[1],
    id: parts[2] || null,
    action: parts[3] || null,
  };
}
