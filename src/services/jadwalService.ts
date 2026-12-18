// ============================================================
// JADWAL SERVICE — Cloudflare D1 CRUD
// iCentre At-Tauhid Jadwal Pelajaran Module
//
// Perpindahan dari Firestore ke D1:
//   jadwal_guru / jadwal_mapel / jadwal_kelas / jadwal_alokasi /
//   jadwal_pengaturan  -> tabel khusus di D1, dilayani rute
//                         /api/jadwal-akademik (rute mengembalikan
//                         { ok:true, data:[...] } dengan kolom snake_case,
//                         sehingga dipetakan kembali ke tipe aplikasi di sini).
//   jadwal_draft / jadwal_slots -> belum punya tabel, disimpan sebagai
//                         dokumen JSON di app_documents lewat /api/docs.
// ============================================================

import { getAuth } from 'firebase/auth';
import { docsApi } from '@/services/d1/docStore';
import type {
  JadwalGuru, JadwalMapel, JadwalKelas, AlokasiMapel,
  PengaturanJadwal, SlotJadwal, DraftJadwal,
  Institusi, Semester, HariAktif, StatusGuru, JamTidakBersedia
} from '../lib/scheduler/types';

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

// ── Nama tujuan D1 ────────────────────────────────────────────────────
// Rute /api/jadwal-akademik memakai segmen pendek (bukan nama tabel):
//   guru | mapel | kelas | alokasi | pengaturan  -> tabel jadwal_* di D1
//   jadwal_draft | jadwal_slots -> belum bertabel -> app_documents (/api/docs)
const API = `${BASE_URL}/api/jadwal-akademik`;
const COL = {
  GURU:        'guru',
  MAPEL:       'mapel',
  KELAS:       'kelas',
  ALOKASI:     'alokasi',
  PENGATURAN:  'pengaturan',
  DRAFT:       'jadwal_draft',
  SLOTS:       'jadwal_slots',
} as const;

// ── Helpers ───────────────────────────────────────────────────────────
const now = () => new Date().toISOString();

async function idToken(): Promise<string | null> {
  try {
    const user = getAuth().currentUser;
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}

/** Panggil rute /api/jadwal-akademik dengan ID token Firebase. */
async function akademikFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  const token = await idToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(`${API}${path}`, { ...init, headers });
  const text = await resp.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!resp.ok || !json || json.ok === false) {
    throw new Error((json && json.error) || `HTTP ${resp.status} pada ${path}`);
  }
  return json.data as T;
}

const listAkademik = <T = any>(path: string) => akademikFetch<T[]>(`/${path}`);
const writeAkademik = (path: string, body: unknown) =>
  akademikFetch<{ id: string }>(`/${path}`, { method: 'POST', body: JSON.stringify(body) });
const removeAkademik = (path: string, id: string) =>
  akademikFetch(`/${path}/${encodeURIComponent(id)}`, { method: 'DELETE' });

/** Kolom TEXT berisi array JSON (institusi, mapel_diampu, dsb.) -> array. */
const asArray = <T>(v: unknown): T[] => Array.isArray(v) ? (v as T[]) : [];

// ── Pemetaan baris D1 (snake_case) <-> tipe aplikasi (camelCase) ───────
const rowToGuru = (r: any): JadwalGuru => ({
  id: r.id,
  kodeGuru: r.kode_guru || '',
  nama: r.nama || '',
  email: r.email || '',
  institusi: asArray<Institusi>(r.institusi),
  status: (r.status || 'aktif') as StatusGuru,
  warna: r.warna || '',
  maksimalJamHari: Number(r.maksimal_jam_hari ?? 8),
  maksimalJamMinggu: Number(r.maksimal_jam_minggu ?? 40),
  hariLibur: asArray<HariAktif>(r.hari_libur),
  jamTidakBersedia: asArray<JamTidakBersedia>(r.jam_tidak_bersedia),
  mapelDiampu: asArray<string>(r.mapel_diampu),
  createdAt: r.created_at || undefined,
  updatedAt: r.updated_at || undefined,
});

const rowToMapel = (r: any): JadwalMapel => ({
  id: r.id,
  kode: r.kode || '',
  namaMapel: r.nama_mapel || '',
  durasiPerJP: Number(r.durasi_per_jp ?? 45),
  kategori: r.kategori,
  prioritasPagi: !!r.prioritas_pagi,
  warna: r.warna || '',
  institusi: asArray<Institusi>(r.institusi),
  createdAt: r.created_at || undefined,
});

const rowToKelas = (r: any): JadwalKelas => ({
  id: r.id,
  kodeKelas: r.kode_kelas || '',
  namaKelas: r.nama_kelas || '',
  tingkat: r.tingkat || '',
  rombel: r.rombel || '',
  institusi: r.institusi,
  tahunAjaran: r.tahun_ajaran || '',
  waliKelasId: r.wali_kelas_id || undefined,
  waliKelasNama: r.wali_kelas_nama || undefined,
});

const rowToAlokasi = (r: any): AlokasiMapel => ({
  id: r.id,
  kelasId: r.kelas_id || '',
  mapelId: r.mapel_id || '',
  guruId: r.guru_id || '',
  jpPerMinggu: Number(r.jp_per_minggu ?? 0),
  tahunAjaran: r.tahun_ajaran || '',
  semester: r.semester,
  institusi: r.institusi,
});

const rowToPengaturan = (r: any): PengaturanJadwal => ({
  id: r.id,
  institusi: r.institusi,
  tahunAjaran: r.tahun_ajaran || '',
  semester: r.semester,
  hariAktif: asArray<HariAktif>(r.hari_aktif),
  slotWaktu: asArray(r.slot_waktu),
  slotWaktuPerHari: (r.slot_waktu_per_hari || {}) as PengaturanJadwal['slotWaktuPerHari'],
  jpPrioritasPagi: asArray<number>(r.jp_prioritas_pagi),
});

// ════════════════════════════════════════════════════════════════
// GURU
// ════════════════════════════════════════════════════════════════

export const getJadwalGuruList = async (institusi?: Institusi): Promise<JadwalGuru[]> => {
  // D1: jadwal_guru — filter institusi dilakukan di klien seperti semantik
  // Firestore lama (guru tanpa institusi dianggap berlaku untuk semua).
  const rows = await listAkademik(COL.GURU);
  const allGuru = rows.map(rowToGuru);
  if (!institusi) return allGuru;
  return allGuru.filter(g => !g.institusi || g.institusi.length === 0 || g.institusi.includes(institusi));
};

export const saveJadwalGuru = async (guru: JadwalGuru): Promise<void> => {
  const id = guru.id || crypto.randomUUID();
  await writeAkademik(COL.GURU, {
    ...guru,
    institusi: (guru.institusi && guru.institusi.length > 0) ? guru.institusi : ['SMPITA'],
    status: guru.status || 'aktif',
    id,
    updatedAt: now()
  });
};

export const deleteJadwalGuru = async (id: string): Promise<void> => {
  await removeAkademik(COL.GURU, id);
};

// ════════════════════════════════════════════════════════════════
// MATA PELAJARAN
// ════════════════════════════════════════════════════════════════

export const getJadwalMapelList = async (institusi?: Institusi): Promise<JadwalMapel[]> => {
  // D1: jadwal_mapel (institusi disimpan sebagai array JSON).
  const rows = await listAkademik(COL.MAPEL);
  const all = rows.map(rowToMapel);
  if (!institusi) return all;
  return all.filter(m => m.institusi.includes(institusi));
};

export const saveJadwalMapel = async (mapel: JadwalMapel): Promise<void> => {
  const id = mapel.id || crypto.randomUUID();
  await writeAkademik(COL.MAPEL, { ...mapel, id });
};

export const deleteJadwalMapel = async (id: string): Promise<void> => {
  await removeAkademik(COL.MAPEL, id);
};

// ════════════════════════════════════════════════════════════════
// KELAS
// ════════════════════════════════════════════════════════════════

export const getJadwalKelasList = async (institusi?: Institusi): Promise<JadwalKelas[]> => {
  // D1: jadwal_kelas (institusi scalar, sama seperti where('institusi','==',...)).
  const rows = await listAkademik(COL.KELAS);
  const all = rows.map(rowToKelas);
  if (!institusi) return all;
  return all.filter(k => k.institusi === institusi);
};

export const saveJadwalKelas = async (kelas: JadwalKelas): Promise<void> => {
  const id = kelas.id || crypto.randomUUID();
  await writeAkademik(COL.KELAS, { ...kelas, id });
};

export const deleteJadwalKelas = async (id: string): Promise<void> => {
  await removeAkademik(COL.KELAS, id);
};

// ════════════════════════════════════════════════════════════════
// ALOKASI MAPEL
// ════════════════════════════════════════════════════════════════

export const getAlokasiMapelList = async (
  institusi: Institusi,
  tahunAjaran: string,
  semester: Semester
): Promise<AlokasiMapel[]> => {
  // D1: jadwal_alokasi dengan filter institusi + tahun ajaran + semester.
  const qs = new URLSearchParams({ institusi, tahun_ajaran: tahunAjaran, semester }).toString();
  const rows = await akademikFetch<any[]>(`/${COL.ALOKASI}?${qs}`);
  return rows.map(rowToAlokasi);
};

export const saveAlokasiMapel = async (alokasi: AlokasiMapel): Promise<void> => {
  const id = alokasi.id || `${alokasi.kelasId}_${alokasi.mapelId}_${alokasi.guruId}`;
  await writeAkademik(COL.ALOKASI, { ...alokasi, id });
};

export const deleteAlokasiMapel = async (id: string): Promise<void> => {
  await removeAkademik(COL.ALOKASI, id);
};

export const saveBulkAlokasiMapel = async (alokasiList: AlokasiMapel[]): Promise<void> => {
  // Tulis per dokumen ke D1; diparalelkan agar setara writeBatch Firestore.
  await Promise.all(alokasiList.map(alokasi => saveAlokasiMapel(alokasi)));
};

export const clearAllJadwalMasterData = async (
  institusi: Institusi
): Promise<void> => {
  // Hapus seluruh master data satu institusi dari tabel D1 terkait.
  const qs = `institusi=${encodeURIComponent(institusi)}`;
  const [mapel, guru, kelas, alokasi] = await Promise.all([
    getJadwalMapelList(institusi),
    listAkademik<any>(`${COL.GURU}?institusi=${encodeURIComponent(institusi)}`),
    getJadwalKelasList(institusi),
    listAkademik<any>(`${COL.ALOKASI}?${qs}`),
  ]);

  // jadwal_guru.institusi adalah array JSON -> hanya baris yang benar-benar
  // memuat institusi ini yang ikut terhapus (sama seperti array-contains).
  const guruTerpilih = guru.filter(g => asArray<Institusi>(g.institusi).includes(institusi));

  await Promise.all([
    ...mapel.map(m => deleteJadwalMapel(m.id)),
    ...guruTerpilih.map(g => deleteJadwalGuru(g.id)),
    ...kelas.map(k => deleteJadwalKelas(k.id)),
    ...alokasi.map(a => deleteAlokasiMapel(a.id)),
  ]);
};

// ════════════════════════════════════════════════════════════════
// PENGATURAN JADWAL
// ════════════════════════════════════════════════════════════════

export const getPengaturanJadwal = async (
  institusi: Institusi,
  tahunAjaran: string,
  semester: Semester
): Promise<PengaturanJadwal | null> => {
  // D1: jadwal_pengaturan, id = institusi_tahun_ajaran_semester.
  const id = `${institusi}_${tahunAjaran}_${semester}`.replace(/\//g, '-');
  const rows = await akademikFetch<any[]>(`/${COL.PENGATURAN}?id=${encodeURIComponent(id)}`);
  const row = rows.find(r => r.id === id);
  return row ? rowToPengaturan(row) : null;
};

export const savePengaturanJadwal = async (pengaturan: PengaturanJadwal): Promise<void> => {
  const id = `${pengaturan.institusi}_${pengaturan.tahunAjaran}_${pengaturan.semester}`.replace(/\//g, '-');
  await writeAkademik(COL.PENGATURAN, { ...pengaturan, id });
};

// ════════════════════════════════════════════════════════════════
// DRAFT JADWAL (hasil generate)
// ════════════════════════════════════════════════════════════════

export const getDraftJadwal = async (
  institusi: Institusi,
  tahunAjaran: string,
  semester: Semester
): Promise<DraftJadwal | null> => {
  // D1 app_documents: koleksi 'jadwal_draft', id dokumen sama dengan id Firestore lama.
  const id = `${institusi}_${tahunAjaran}_${semester}`.replace(/\//g, '-');
  const doc = await docsApi.get<DraftJadwal>(COL.DRAFT, id);
  return doc ?? null;
};

export const saveDraftJadwal = async (draft: DraftJadwal): Promise<void> => {
  const id = `${draft.institusi}_${draft.tahunAjaran}_${draft.semester}`.replace(/\//g, '-');
  await docsApi.update(COL.DRAFT, id, { ...draft, id });
};

export const publishJadwal = async (
  institusi: Institusi,
  tahunAjaran: string,
  semester: Semester
): Promise<void> => {
  const id = `${institusi}_${tahunAjaran}_${semester}`.replace(/\//g, '-');
  await docsApi.update(COL.DRAFT, id, {
    status: 'published',
    publishedAt: now()
  });
};

// ── Save individual slot changes (lock/unlock/edit) ──────────────────
export const updateSlotJadwal = async (
  draftId: string,
  slots: SlotJadwal[]
): Promise<void> => {
  // Slot hasil edit ditulis ke dokumen draft yang sama di app_documents.
  await docsApi.update(COL.DRAFT, draftId, { slots, updatedAt: now() });
};

// ════════════════════════════════════════════════════════════════
// IMPORT DATA FROM EXISTING STAFF (ScheduleBuilder compatibility)
// ════════════════════════════════════════════════════════════════

// Helper: normTeacherName untuk normalisasi gelar & nama guru
export const normTeacherName = (str: string): string => {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/,\s*(s\.?t|s\.?pd|m\.?pd|s\.?ag|lc|m\.?a|s\.?e|m\.?m|s\.?kom|s\.?si|s\.?sos|dr|drs|h|hj)\.?/gi, '')
    .replace(/[^a-z0-9]/gi, '');
};

export const importGuruFromStaff = async (
  staffList: Array<{ name: string; email: string; position?: string }>,
  institusi: Institusi
): Promise<JadwalGuru[]> => {
  const existingGuru = await getJadwalGuruList();
  
  const existingEmailMap = new Map<string, JadwalGuru>();
  const existingNameMap = new Map<string, JadwalGuru>();

  existingGuru.forEach(g => {
    if (g.email) existingEmailMap.set(g.email.toLowerCase().trim(), g);
    const n = normTeacherName(g.nama);
    if (n) existingNameMap.set(n, g);
  });

  const newGuru: JadwalGuru[] = [];
  // Gabungan (merge) dilakukan di klien lalu dikirim sebagai objek penuh,
  // karena rute D1 menulis seluruh baris (setara setDoc merge:true).
  const writes: Array<Promise<void>> = [];

  staffList.forEach(s => {
    const sEmail = (s.email || '').toLowerCase().trim();
    const sNameNorm = normTeacherName(s.name || '');

    if (!sNameNorm) return;

    // Check if teacher already exists by email or normalized name
    const matchGuru = (sEmail && existingEmailMap.get(sEmail)) || existingNameMap.get(sNameNorm);

    if (matchGuru) {
      // Update existing teacher's email/name/institusi if needed
      const updatedInstitusi = Array.from(new Set([...(matchGuru.institusi || []), institusi]));
      const updated: JadwalGuru = {
        ...matchGuru,
        institusi: updatedInstitusi,
        email: sEmail || matchGuru.email,
        nama: s.name || matchGuru.nama,
        updatedAt: now(),
      };
      writes.push(saveJadwalGuru(updated));
      existingEmailMap.set(updated.email.toLowerCase().trim(), updated);
      existingNameMap.set(normTeacherName(updated.nama), updated);
    } else {
      // Insert new teacher
      const gId = crypto.randomUUID();
      const g: JadwalGuru = {
        id: gId,
        kodeGuru: (sEmail ? sEmail.split('@')[0] : s.name.split(/\s+/).map(w => w[0]).join('')).toUpperCase().substring(0, 6),
        nama: s.name,
        email: sEmail || `${sNameNorm}@attauhid.sch.id`,
        jabatan: s.position || 'Guru',
        institusi: [institusi],
        status: 'aktif' as const,
        warna: `hsl(${Math.floor(Math.random() * 360)}, 65%, 50%)`,
        maksimalJamHari: 8,
        maksimalJamMinggu: 40,
        hariLibur: [] as HariAktif[],
        jamTidakBersedia: [],
        mapelDiampu: [],
        createdAt: now(),
      };
      newGuru.push(g);
      if (g.email) existingEmailMap.set(g.email, g);
      existingNameMap.set(sNameNorm, g);
      writes.push(saveJadwalGuru(g));
    }
  });

  await Promise.all(writes);
  return await getJadwalGuruList();
};

// ════════════════════════════════════════════════════════════════
// DEFAULT PENGATURAN SMPITA
// ════════════════════════════════════════════════════════════════

export const getDefaultPengaturanSMPITA = (
  tahunAjaran: string,
  semester: Semester
): PengaturanJadwal => ({
  id: `SMPITA_${tahunAjaran}_${semester}`.replace(/\//g, '-'),
  institusi: 'SMPITA',
  tahunAjaran,
  semester,
  hariAktif: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
  jpPrioritasPagi: [1, 2, 3],
  slotWaktu: [
    { jpKe: 1,  mulai: '07:00', selesai: '07:45', tipe: 'belajar',   label: 'JP 1' },
    { jpKe: 2,  mulai: '07:45', selesai: '08:30', tipe: 'belajar',   label: 'JP 2' },
    { jpKe: 3,  mulai: '08:30', selesai: '09:15', tipe: 'belajar',   label: 'JP 3' },
    { jpKe: 4,  mulai: '09:15', selesai: '09:30', tipe: 'istirahat', label: 'Istirahat I' },
    { jpKe: 5,  mulai: '09:30', selesai: '10:15', tipe: 'belajar',   label: 'JP 4' },
    { jpKe: 6,  mulai: '10:15', selesai: '11:00', tipe: 'belajar',   label: 'JP 5' },
    { jpKe: 7,  mulai: '11:00', selesai: '11:45', tipe: 'belajar',   label: 'JP 6' },
    { jpKe: 8,  mulai: '11:45', selesai: '12:30', tipe: 'shalat',    label: 'Shalat Dzuhur' },
    { jpKe: 9,  mulai: '12:30', selesai: '13:15', tipe: 'belajar',   label: 'JP 7' },
    { jpKe: 10, mulai: '13:15', selesai: '14:00', tipe: 'belajar',   label: 'JP 8' },
  ],
});
