/**
 * d1/kegiatanPanitiaApi.ts
 * Lapisan fetch modul Panitia Kegiatan (Worker + D1).
 *
 * Endpoint Worker: /api/kegiatan-panitia (lihat routes/kegiatan-panitia.ts).
 * Semua respons dibungkus `{ ok: true, data }`; helper di bawah membuka bungkus itu.
 * Token Firebase ID diambil otomatis dari currentUser — tidak ada API key di klien.
 */

import { getAuth } from 'firebase/auth';
import type {
  GambarTtdSertifikat,
  JadwalPesertaInfo,
  KegiatanDetail,
  KegiatanListResponse,
  KegiatanPublikInfo,
  KegiatanRow,
  PendaftaranStatus,
  SiaranMateri,
  SiaranPanelInfo,
  SiaranPublikInfo,
  SiaranState,
} from '@/types/kegiatanPanitia';

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = getAuth().currentUser;
  if (user) {
    try {
      headers.Authorization = `Bearer ${await user.getIdToken()}`;
    } catch {
      // Biarkan tanpa token; Worker akan menjawab 401 dengan pesan yang jelas.
    }
  }
  return headers;
}

async function readPayload<T>(resp: Response): Promise<T> {
  let payload: { ok?: boolean; data?: T; error?: string } = {};
  try {
    payload = await resp.json();
  } catch {
    throw new Error(`Respons API tidak dapat dibaca (HTTP ${resp.status})`);
  }

  if (!resp.ok || payload.ok === false) {
    throw new Error(payload.error || `HTTP ${resp.status}`);
  }
  return payload.data as T;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const resp = await fetch(`${BASE_URL}/api/kegiatan-panitia${path}`, {
    ...init,
    headers: { ...(await authHeaders()), ...(init.headers as Record<string, string> | undefined) },
  });
  return readPayload<T>(resp);
}

/**
 * Jalur publik: sengaja TIDAK mengirim token. Token kedaluwarsa milik staf yang
 * sedang login akan membuat Worker menolak permintaan sebelum sampai ke rute
 * publik, padahal pendaftar tidak butuh sesi.
 */
async function requestPublic<T>(path: string, init: RequestInit = {}): Promise<T> {
  const resp = await fetch(`${BASE_URL}/api/kegiatan-panitia${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers as Record<string, string> | undefined) },
  });
  return readPayload<T>(resp);
}

export type ChildKind = 'tugas' | 'peserta' | 'ruang' | 'anggota' | 'rundown';

const withItem = (path: string, itemId?: string | null): string =>
  itemId ? `${path}?itemId=${encodeURIComponent(itemId)}` : path;

export const kegiatanPanitiaApi = {
  list: () => request<KegiatanListResponse>(''),

  detail: (eventId: string) => request<KegiatanDetail>(`/${encodeURIComponent(eventId)}`),

  createEvent: (body: Record<string, unknown>) =>
    request<{ id: string }>('', { method: 'POST', body: JSON.stringify(body) }),

  updateEvent: (eventId: string, body: Record<string, unknown>) =>
    request<{ id: string }>(`/${encodeURIComponent(eventId)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteEvent: (eventId: string) =>
    request<void>(`/${encodeURIComponent(eventId)}`, { method: 'DELETE' }),

  saveChild: (
    eventId: string,
    kind: ChildKind,
    body: Record<string, unknown>,
    itemId?: string | null,
  ) => request<{ id: string }>(
    withItem(`/${encodeURIComponent(eventId)}/${kind}`, itemId),
    { method: itemId ? 'PUT' : 'POST', body: JSON.stringify(body) },
  ),

  deleteChild: (eventId: string, kind: ChildKind, itemId: string) =>
    request<void>(
      withItem(`/${encodeURIComponent(eventId)}/${kind}`, itemId),
      { method: 'DELETE' },
    ),

  saveAbsensi: (eventId: string, body: Record<string, unknown>) =>
    request<{ count: number; duplikat?: boolean; sesi?: string; waktu?: string }>(
      `/${encodeURIComponent(eventId)}/absensi`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  /**
   * Penempatan ruang massal. Kirim `items: [{ peserta_id, ruang_id }]` untuk
   * hasil "bagi otomatis", atau `ruang_id` + `peserta_ids` untuk pindah sekaligus.
   */
  simpanPenempatan: (eventId: string, body: Record<string, unknown>) =>
    request<{ count: number }>(`/${encodeURIComponent(eventId)}/penempatan`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteAbsensi: (eventId: string, pesertaId: string, tanggal: string) =>
    request<void>(
      `/${encodeURIComponent(eventId)}/absensi?pesertaId=${encodeURIComponent(pesertaId)}&tanggal=${encodeURIComponent(tanggal)}`,
      { method: 'DELETE' },
    ),

  createSertifikat: (eventId: string, body: Record<string, unknown>) =>
    request<{ created: number; ids?: string[]; skipped?: number }>(
      `/${encodeURIComponent(eventId)}/sertifikat`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  updateSertifikat: (eventId: string, sertifikatId: string, body: Record<string, unknown>) =>
    request<{ id: string }>(
      withItem(`/${encodeURIComponent(eventId)}/sertifikat`, sertifikatId),
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteSertifikat: (eventId: string, sertifikatId: string) =>
    request<void>(
      withItem(`/${encodeURIComponent(eventId)}/sertifikat`, sertifikatId),
      { method: 'DELETE' },
    ),

  deleteSertifikatBulk: (eventId: string, ids: string[]) =>
    request<{ deleted: number }>(
      `/${encodeURIComponent(eventId)}/sertifikat`,
      { method: 'DELETE', body: JSON.stringify({ ids }) },
    ),

  getSertifikatTtd: (eventId: string) =>
    request<GambarTtdSertifikat>(`/${encodeURIComponent(eventId)}/sertifikat-ttd`),

  saveSertifikatTtd: (
    eventId: string,
    gambar: Pick<GambarTtdSertifikat, 'tandaTangan' | 'stempel'>,
  ) => request<GambarTtdSertifikat>(`/${encodeURIComponent(eventId)}/sertifikat-ttd`, {
    method: 'PUT',
    body: JSON.stringify(gambar),
  }),

  // ── Pendaftaran publik (tanpa sesi) ──
  publicInfo: (eventId: string) =>
    requestPublic<KegiatanPublikInfo>(`/${encodeURIComponent(eventId)}/publik`),

  daftarPublik: (eventId: string, body: Record<string, unknown>) =>
    requestPublic<{ kode: string; nama: string; status: PendaftaranStatus }>(
      `/${encodeURIComponent(eventId)}/daftar-publik`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  /** Rundown untuk pendaftar: verifikasi kode pendaftaran + nomor WhatsApp. */
  jadwalPeserta: (eventId: string, kode: string, kontak: string) =>
    requestPublic<JadwalPesertaInfo>(
      `/${encodeURIComponent(eventId)}/jadwal-peserta`,
      { method: 'POST', body: JSON.stringify({ kode, kontak }) },
    ),

  // ── Kelola pendaftar (staf berwenang) ──
  updatePendaftaran: (eventId: string, itemId: string, status: PendaftaranStatus) =>
    request<{ id: string; status: PendaftaranStatus }>(
      withItem(`/${encodeURIComponent(eventId)}/pendaftaran`, itemId),
      { method: 'PUT', body: JSON.stringify({ status }) },
    ),

  promotePendaftaran: (eventId: string, itemId: string) =>
    request<{ peserta_id: string }>(
      withItem(`/${encodeURIComponent(eventId)}/pendaftaran`, itemId),
      { method: 'POST' },
    ),

  /** Jadikan beberapa pendaftar sebagai peserta sekaligus (maks 50 per permintaan). */
  promotePendaftaranBatch: (eventId: string, itemIds: string[]) =>
    request<{ created: number }>(
      `/${encodeURIComponent(eventId)}/pendaftaran`,
      { method: 'POST', body: JSON.stringify({ item_ids: itemIds }) },
    ),

  deletePendaftaran: (eventId: string, itemId: string) =>
    request<void>(
      withItem(`/${encodeURIComponent(eventId)}/pendaftaran`, itemId),
      { method: 'DELETE' },
    ),

  // ── Siaran kegiatan (proyektor bersama) ──
  /** Publik: tanpa token, dipolling halaman /siaran/:id. */
  siaranPublik: (eventId: string) =>
    requestPublic<SiaranPublikInfo>(`/${encodeURIComponent(eventId)}/siaran`),

  siaranPanel: (eventId: string) =>
    request<SiaranPanelInfo>(`/${encodeURIComponent(eventId)}/siaran-materi`),

  simpanSiaranMateri: (
    eventId: string,
    body: { judul: string; slides: string[] },
    itemId?: string | null,
  ) => request<SiaranMateri>(
    withItem(`/${encodeURIComponent(eventId)}/siaran-materi`, itemId),
    { method: itemId ? 'PUT' : 'POST', body: JSON.stringify(body) },
  ),

  hapusSiaranMateri: (eventId: string, itemId: string) =>
    request<void>(
      withItem(`/${encodeURIComponent(eventId)}/siaran-materi`, itemId),
      { method: 'DELETE' },
    ),

  simpanSiaran: (
    eventId: string,
    body: {
      aktif: boolean;
      tampilan: SiaranState['tampilan'];
      materi_id: string;
      halaman: number;
      pengumuman: string;
      video_url: string;
    },
  ) => request<{ state: SiaranState }>(
    `/${encodeURIComponent(eventId)}/siaran`,
    { method: 'PUT', body: JSON.stringify(body) },
  ),
};

export type { KegiatanRow };
