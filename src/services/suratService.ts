/**
 * suratService.ts
 *
 * Client untuk arsip surat resmi (`/api/surat` di Cloudflare Worker).
 *
 * Kenapa berkas tidak diunduh lewat <a href> biasa: endpoint download dijaga
 * oleh Authorization header + pemeriksaan peran di Worker, dan kunci penyimpanan
 * (R2/Cloudinary) sengaja tidak pernah dibagikan ke browser. Jadi byte PDF selalu
 * diambil lewat fetch ber-token lalu dijadikan Object URL sementara.
 */

import { getAuth } from 'firebase/auth';

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

// ─── Tipe ─────────────────────────────────────────────────────────────────────

export type SuratStatus = 'draft' | 'sent_to_foundation';
export type SuratSumber = 'generate_app' | 'unggah_ttd';

export interface SuratVersiInfo {
  id: string;
  suratId: string;
  versi: number;
  sumber: SuratSumber;
  filename: string;
  mime: string;
  sizeBytes: number;
  catatan?: string;
  diunggahOleh?: string;
  diunggahOlehNama?: string;
  createdAt: string;
  aktif: boolean;
}

export interface Surat {
  id: string;
  jenis: string;
  refTable?: string;
  refId?: string;
  nomorSurat?: string;
  judul: string;
  kepada?: string;
  lembaga?: string;
  status: SuratStatus;
  versiAktif: number;
  punyaVersiTtd: boolean;
  dibuatOleh?: string;
  dibuatOlehNama?: string;
  dikirimKeYayasanAt?: string;
  catatan?: string;
  createdAt: string;
  updatedAt: string;
  jumlahVersi: number;
  versiTerbaru: number;
  versi?: SuratVersiInfo[];
}

export interface ListSuratParams {
  status?: SuratStatus;
  jenis?: string;
  lembaga?: string;
  refId?: string;
  q?: string;
}

export interface InputSuratBaru {
  jenis: string;
  judul: string;
  nomorSurat?: string;
  refTable?: string;
  refId?: string;
  kepada?: string;
  lembaga?: string;
  catatan?: string;
  /** default 'generate_app' */
  sumber?: SuratSumber;
  /** true = langsung masuk kotak masuk Yayasan */
  kirimKeYayasan?: boolean;
  /** PDF hasil jsPDF / berkas yang dipilih user */
  blob?: Blob;
  filename?: string;
}

// ─── Helper auth ──────────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  try {
    const user = getAuth().currentUser;
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}

async function authHeaders(extra: Record<string, string> = {}): Promise<Headers> {
  const token = await getIdToken();
  const h = new Headers({ Accept: 'application/json', ...extra });
  if (token) h.set('Authorization', `Bearer ${token}`);
  return h;
}

async function json<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = await authHeaders((init.headers as Record<string, string>) || {});
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const resp = await fetch(`${BASE_URL}${path}`, { ...init, headers, credentials: 'omit' });
  const teks = await resp.text();
  let body: unknown = {};
  try { body = teks ? JSON.parse(teks) : {}; } catch {
    throw new Error(`Respons server tidak dapat dibaca (HTTP ${resp.status})`);
  }
  const parsed = body as { ok?: boolean; data?: T; error?: string };
  if (!resp.ok || parsed.ok === false) {
    throw new Error(parsed.error || `HTTP ${resp.status}`);
  }
  return parsed.data as T;
}

/** Blob → base64 murni untuk body JSON (jsPDF sudah menghasilkan base64). */
async function blobKeBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < buf.length; i += CHUNK) {
    bin += String.fromCharCode(...buf.subarray(i, i + CHUNK));
  }
  return btoa(bin);
}

// ─── API ──────────────────────────────────────────────────────────────────────

export async function listSurat(params: ListSuratParams = {}): Promise<Surat[]> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.jenis) qs.set('jenis', params.jenis);
  if (params.lembaga) qs.set('lembaga', params.lembaga);
  if (params.refId) qs.set('ref_id', params.refId);
  if (params.q) qs.set('q', params.q);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await json<{ data?: Surat[] } | Surat[]>(`/api/surat${suffix}`);
  // Worker membalut daftar di { ok, data, total } — json() sudah membuka lapis
  // terluar, jadi di sini tinggal normalisasi bentuk.
  return Array.isArray(data) ? data : ((data as { data?: Surat[] })?.data ?? []);
}

export async function detailSurat(id: string): Promise<Surat> {
  return json<Surat>(`/api/surat/${id}`);
}

export async function buatSurat(input: InputSuratBaru): Promise<Surat> {
  const body: Record<string, unknown> = {
    jenis: input.jenis,
    judul: input.judul,
    nomor_surat: input.nomorSurat,
    ref_table: input.refTable,
    ref_id: input.refId,
    kepada: input.kepada,
    lembaga: input.lembaga,
    catatan: input.catatan,
    sumber: input.sumber ?? 'generate_app',
    kirim_ke_yayasan: input.kirimKeYayasan === true,
  };
  if (input.blob) {
    body.berkas_base64 = await blobKeBase64(input.blob);
    body.filename = input.filename || 'surat.pdf';
    body.mime = input.blob.type || 'application/pdf';
  }
  return json<Surat>('/api/surat', { method: 'POST', body: JSON.stringify(body) });
}

/** Tambah versi — mis. PDF yang sudah ditandatangani & distempel. */
export async function tambahVersiSurat(
  id: string,
  blob: Blob,
  opts: { sumber?: SuratSumber; catatan?: string; filename?: string } = {}
): Promise<Surat> {
  return json<Surat>(`/api/surat/${id}/versi`, {
    method: 'POST',
    body: JSON.stringify({
      sumber: opts.sumber ?? 'unggah_ttd',
      catatan: opts.catatan,
      berkas_base64: await blobKeBase64(blob),
      filename: opts.filename || (blob instanceof File ? blob.name : 'surat-ttd.pdf'),
      mime: blob.type || 'application/pdf',
    }),
  });
}

export async function kirimSuratKeYayasan(id: string): Promise<Surat> {
  return json<Surat>(`/api/surat/${id}/kirim`, { method: 'PATCH', body: JSON.stringify({}) });
}

export async function ubahSurat(id: string, patch: Record<string, unknown>): Promise<Surat> {
  return json<Surat>(`/api/surat/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
}

export async function hapusSurat(id: string): Promise<{ id: string; dihapus: number }> {
  return json<{ id: string; dihapus: number }>(`/api/surat/${id}`, { method: 'DELETE' });
}

/**
 * Ambil byte PDF (berguard). `versi` kosong = versi aktif.
 * `inline` untuk pratinjau di tab baru lewat Object URL.
 */
export async function unduhSuratBlob(id: string, versi?: number): Promise<Blob> {
  const qs = versi && versi > 0 ? `?v=${versi}` : '';
  const resp = await fetch(`${BASE_URL}/api/surat/${id}/download${qs}`, {
    headers: await authHeaders(),
    credentials: 'omit',
  });
  if (!resp.ok) {
    let pesan = `HTTP ${resp.status}`;
    try {
      const err = await resp.json() as { error?: string };
      if (err?.error) pesan = err.error;
    } catch { /* respons bukan JSON */ }
    throw new Error(pesan);
  }
  return await resp.blob();
}

/** Simpan Blob ke perangkat user tanpa menaruh apa pun di server. */
export function simpanBlobKePerangkat(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.replace(/[^\w.\-]/g, '_');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Buka pratinjau PDF di tab baru. Return true bila tab tidak diblokir popup. */
export async function pratinjauSurat(id: string, versi?: number): Promise<boolean> {
  const blob = await unduhSuratBlob(id, versi);
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return Boolean(win);
}

export async function cekBackendPenyimpanan(): Promise<{ backend: string | null; siap: boolean; pesan?: string | null }> {
  return json<{ backend: string | null; siap: boolean; pesan?: string | null }>('/api/surat/meta/backend');
}

// ─── Gambar tanda tangan per lembaga ──────────────────────────────────────────

/** Kunci yang sama dengan `KEPALA_LEMBAGA` — TK punya kepala sendiri. */
export type LembagaTtd = 'TK' | 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA';

export interface TtdSurat {
  tandaTangan: string | null;
  stempel: string | null;
  updatedAt?: string;
}

export async function ambilTtdSurat(): Promise<Partial<Record<LembagaTtd, TtdSurat>>> {
  return json<Partial<Record<LembagaTtd, TtdSurat>>>('/api/surat/ttd');
}

/** Simpan sepasang gambar satu lembaga; kirim null untuk menghapusnya. */
export async function simpanTtdSurat(
  lembaga: LembagaTtd,
  gambar: { tandaTangan: string | null; stempel: string | null }
): Promise<void> {
  await json(`/api/surat/ttd`, {
    method: 'PUT',
    body: JSON.stringify({ lembaga, tanda_tangan: gambar.tandaTangan, stempel: gambar.stempel }),
  });
}

/**
 * Berkas pindai/foto → data URL PNG yang sudah diperkecil.
 *
 * Kenapa dikompres: gambar resolusi kamera bisa 3–5 MB dan akan menyatu ke
 * dalam PDF (pdf surat ini sudah terlalu besar karena kop — lihat task #38).
 * Untuk tinggi cetak ±18 mm, 420 px lebih dari cukup.
 */
export function berkasKeDataUrlTerkecil(file: File, maksPx = 420): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Berkas gambar tidak dapat dibaca'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Berkas bukan gambar PNG/JPEG yang valid'));
      img.onload = () => {
        const skala = Math.min(1, maksPx / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * skala));
        const h = Math.max(1, Math.round(img.height * skala));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Kanvas tidak tersedia di browser ini')); return; }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// ─── Label tampilan ───────────────────────────────────────────────────────────

export const SUMBER_LABEL: Record<SuratSumber, string> = {
  generate_app: 'Draf aplikasi',
  unggah_ttd: 'Versi bertanda tangan',
};

export const STATUS_LABEL: Record<SuratStatus, string> = {
  draft: 'Draf panitia',
  sent_to_foundation: 'Terkirim ke Yayasan',
};

export const JENIS_SPMB_SURAT_KETERANGAN = 'spmb_surat_keterangan';

export const formatUkuran = (bytes: number): string => {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
};

export const formatTanggalSurat = (iso?: string | null): string => {
  if (!iso) return '-';
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
};
