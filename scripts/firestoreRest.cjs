/**
 * firestoreRest.cjs
 *
 * Helper baca Firestore proyek LIVE (sipaksa-icentre-874ee) lewat REST API
 * + web API key, tanpa service account. Dipakai script migrasi satu-kali
 * selama masa transisi login ke D1.
 *
 * Aturan live (probe 2026-10-11): authorizedStaff read publik, users &
 * pendingUsers list publik. Helper ini HANYA untuk membaca.
 */

const PROJECT = process.env.FIRESTORE_PROJECT || 'sipaksa-icentre-874ee';
const API_KEY = process.env.FIRESTORE_API_KEY || 'AIzaSyAlJ-om8j_KBErCvfk5sS8dnD5YyJCKUxs';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

/** Konversi nilai REST Firestore ({stringValue:...} dll) ke nilai JS biasa. */
function convertValue(v) {
  if (v === null || v === undefined) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return new Date(v.timestampValue).toISOString();
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(convertValue);
  if ('mapValue' in v) return convertFields(v.mapValue.fields || {});
  if ('geoPointValue' in v) return v.geoPointValue;
  if ('referenceValue' in v) return v.referenceValue;
  if ('bytesValue' in v) return v.bytesValue;
  return null;
}

function convertFields(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields)) out[k] = convertValue(v);
  return out;
}

/**
 * List seluruh dokumen sebuah koleksi (paginasi otomatis).
 * Return: [{ id, data, createTime, updateTime }]
 */
async function listCollection(coll, pageSize = 300) {
  const rows = [];
  let pageToken = '';
  for (;;) {
    const url = `${BASE}/${coll}?key=${API_KEY}&pageSize=${pageSize}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`REST ${coll} gagal: HTTP ${res.status} ${body.slice(0, 300)}`);
    }
    const json = await res.json();
    for (const d of json.documents || []) {
      rows.push({
        id: String(d.name || '').split('/').pop(),
        data: convertFields(d.fields || {}),
        createTime: d.createTime || null,
        updateTime: d.updateTime || null,
      });
    }
    pageToken = json.nextPageToken || '';
    if (!pageToken) break;
  }
  return rows;
}

module.exports = { listCollection, convertValue, convertFields, PROJECT, BASE };
