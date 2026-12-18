/**
 * Helper murni papan tulis rapat (kanvas + penyimpanan lokal).
 * Tanpa dependensi React/DOM supaya bisa diuji lewat check script.
 */

export const VERSI_PAPAN = 1;

export type AlatPapan = 'pen' | 'stabilo' | 'penghapus';
export type AlatGoresan = Exclude<AlatPapan, 'penghapus'>;
export type LatarPapan = 'putih' | 'grid' | 'titik';

export interface TitikGoresan {
  /** Posisi horizontal ternormalisasi 0–1 terhadap lebar kanvas. */
  x: number;
  /** Posisi vertikal ternormalisasi 0–1 terhadap tinggi kanvas. */
  y: number;
  /** Tekanan stylus 0–1 (0.5 untuk mouse/sentuhan biasa). */
  t: number;
}

export interface Goresan {
  id: string;
  alat: AlatGoresan;
  warna: string;
  /** Ketebalan garis dalam px CSS. */
  tebal: number;
  titik: TitikGoresan[];
}

export interface PapanTersimpan {
  versi: number;
  latar: LatarPapan;
  goresan: Goresan[];
  diperbarui: string;
}

export const LATAR_PAPAN: LatarPapan[] = ['putih', 'grid', 'titik'];

const batasi01 = (nilai: number): number => Math.min(1, Math.max(0, nilai));

export const buatIdGoresan = (): string => {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID();
  return `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

export interface KotakKanvas {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Ubah posisi pointer (clientX/clientY) jadi titik ternormalisasi di dalam kanvas. */
export const normalisasiTitik = (
  clientX: number,
  clientY: number,
  kotak: KotakKanvas,
  tekanan = 0.5,
): TitikGoresan => ({
  x: kotak.width > 0 ? batasi01((clientX - kotak.left) / kotak.width) : 0,
  y: kotak.height > 0 ? batasi01((clientY - kotak.top) / kotak.height) : 0,
  t: batasi01(tekanan),
});

/** Jarak titik (px, py) ke ruas garis (ax, ay)–(bx, by) dalam satuan bebas. */
export const jarakTitikKeSegmen = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number => {
  const dx = bx - ax;
  const dy = by - ay;
  const panjangKuadrat = dx * dx + dy * dy;
  if (panjangKuadrat === 0) return Math.hypot(px - ax, py - ay);
  const posisi = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / panjangKuadrat));
  return Math.hypot(px - (ax + posisi * dx), py - (ay + posisi * dy));
};

/**
 * Cek apakah titik (x, y) ternormalisasi menyentuh goresan pada kanvas
 * berukuran lebar×tinggi CSS px. Dipakai penghapus berbasis goresan.
 */
export const goresanTersentuh = (
  goresan: Pick<Goresan, 'titik' | 'tebal'>,
  x: number,
  y: number,
  radius: number,
  lebar: number,
  tinggi: number,
): boolean => {
  const titik = goresan.titik;
  if (titik.length === 0) return false;
  const batas = radius + goresan.tebal / 2;
  const px = x * lebar;
  const py = y * tinggi;
  if (titik.length === 1) {
    return Math.hypot(px - titik[0].x * lebar, py - titik[0].y * tinggi) <= batas;
  }
  for (let i = 1; i < titik.length; i++) {
    const a = titik[i - 1];
    const b = titik[i];
    const jarak = jarakTitikKeSegmen(
      px, py,
      a.x * lebar, a.y * tinggi,
      b.x * lebar, b.y * tinggi,
    );
    if (jarak <= batas) return true;
  }
  return false;
};

const titikSah = (nilai: unknown): TitikGoresan | null => {
  if (!nilai || typeof nilai !== 'object') return null;
  const obj = nilai as Record<string, unknown>;
  if (typeof obj.x !== 'number' || typeof obj.y !== 'number') return null;
  if (!Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return null;
  return {
    x: batasi01(obj.x),
    y: batasi01(obj.y),
    t: typeof obj.t === 'number' && Number.isFinite(obj.t) ? batasi01(obj.t) : 0.5,
  };
};

const goresanSah = (nilai: unknown): Goresan | null => {
  if (!nilai || typeof nilai !== 'object') return null;
  const obj = nilai as Record<string, unknown>;
  if (obj.alat !== 'pen' && obj.alat !== 'stabilo') return null;
  if (typeof obj.warna !== 'string' || typeof obj.tebal !== 'number') return null;
  if (!Number.isFinite(obj.tebal) || obj.tebal <= 0) return null;
  if (!Array.isArray(obj.titik)) return null;
  const titik = obj.titik.map(titikSah).filter((item): item is TitikGoresan => item !== null);
  if (titik.length === 0) return null;
  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : buatIdGoresan(),
    alat: obj.alat,
    warna: obj.warna,
    tebal: obj.tebal,
    titik,
  };
};

/** Baca papan dari JSON tersimpan; kembalikan null bila data rusak/versi tidak dikenal. */
export const parsePapan = (json: string | null | undefined): PapanTersimpan | null => {
  if (!json) return null;
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;
  if (obj.versi !== VERSI_PAPAN) return null;
  const latar = LATAR_PAPAN.includes(obj.latar as LatarPapan) ? obj.latar as LatarPapan : 'putih';
  const goresan = Array.isArray(obj.goresan)
    ? obj.goresan.map(goresanSah).filter((item): item is Goresan => item !== null)
    : [];
  return {
    versi: VERSI_PAPAN,
    latar,
    goresan,
    diperbarui: typeof obj.diperbarui === 'string' ? obj.diperbarui : '',
  };
};
