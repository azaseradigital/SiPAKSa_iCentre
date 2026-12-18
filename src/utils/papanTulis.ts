/**
 * Helper murni papan tulis rapat (kanvas + penyimpanan lokal).
 * Tanpa dependensi React/DOM supaya bisa diuji lewat check script.
 */

export const VERSI_PAPAN = 1;

export type AlatPapan = 'pen' | 'stabilo' | 'penghapus' | 'seleksi' | 'teks';
export type AlatGoresan = Exclude<AlatPapan, 'penghapus' | 'seleksi'>;
export type LatarPapan = 'putih' | 'grid' | 'titik';
export type SudutSeleksi = 'kiri-atas' | 'kanan-atas' | 'kiri-bawah' | 'kanan-bawah';

export const SKALA_STABILO = 3;
export const FONT_TEKS_PAPAN = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
export const TINGGI_BARIS_TEKS = 1.25;

export interface BatasGoresan {
  kiri: number;
  atas: number;
  kanan: number;
  bawah: number;
}

export interface KotakTampilan {
  x: number;
  y: number;
  lebar: number;
  tinggi: number;
}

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
  /** Ketebalan garis dalam px CSS; untuk alat 'teks' berarti ukuran font px. */
  tebal: number;
  /**
   * Untuk 'pen'/'stabilo': seluruh titik jalur goresan.
   * Untuk 'teks': dua titik sudut kotak teks (kiri-atas dan kanan-bawah).
   */
  titik: TitikGoresan[];
  /** Isi teks (hanya untuk alat 'teks'). */
  teks?: string;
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

/** Kotak batas objek teks dari titik sudutnya (ternormalisasi). */
export const batasKotakTeks = (goresan: Pick<Goresan, 'titik'>): BatasGoresan | null => {
  if (goresan.titik.length < 2) return null;
  let kiri = Infinity;
  let atas = Infinity;
  let kanan = -Infinity;
  let bawah = -Infinity;
  for (const titik of goresan.titik) {
    if (titik.x < kiri) kiri = titik.x;
    if (titik.x > kanan) kanan = titik.x;
    if (titik.y < atas) atas = titik.y;
    if (titik.y > bawah) bawah = titik.y;
  }
  return { kiri, atas, kanan, bawah };
};

/**
 * Cek apakah titik (x, y) ternormalisasi menyentuh goresan pada kanvas
 * berukuran lebar×tinggi CSS px. Dipakai penghapus berbasis goresan.
 */
export const goresanTersentuh = (
  goresan: Pick<Goresan, 'titik' | 'tebal'> & { alat?: AlatGoresan },
  x: number,
  y: number,
  radius: number,
  lebar: number,
  tinggi: number,
): boolean => {
  if (goresan.alat === 'teks') {
    const kotak = batasKotakTeks(goresan);
    if (!kotak) return false;
    const px = x * lebar;
    const py = y * tinggi;
    const kiri = kotak.kiri * lebar - radius;
    const kanan = kotak.kanan * lebar + radius;
    const atas = kotak.atas * tinggi - radius;
    const bawah = kotak.bawah * tinggi + radius;
    return px >= kiri && px <= kanan && py >= atas && py <= bawah;
  }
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

export const tebalTampilanGoresan = (goresan: Pick<Goresan, 'alat' | 'tebal'>): number =>
  goresan.tebal * (goresan.alat === 'stabilo' ? SKALA_STABILO : 1);

/** Uji titik dalam poligon (ray casting), poligon otomatis ditutup dari titik terakhir ke pertama. */
export const titikDalamPoligon = (
  x: number,
  y: number,
  poligon: { x: number; y: number }[],
): boolean => {
  if (poligon.length < 3) return false;
  let dalam = false;
  for (let i = 0, j = poligon.length - 1; i < poligon.length; j = i++) {
    const a = poligon[i];
    const b = poligon[j];
    const memotong = (a.y > y) !== (b.y > y)
      && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x;
    if (memotong) dalam = !dalam;
  }
  return dalam;
};

/** Goresan terpilih bila seluruh titiknya berada di dalam laso. */
export const goresanDalamLaso = (
  goresan: Pick<Goresan, 'titik'> & { alat?: AlatGoresan },
  laso: { x: number; y: number }[],
): boolean => {
  if (goresan.titik.length === 0 || laso.length < 3) return false;
  if (goresan.alat === 'teks') {
    const kotak = batasKotakTeks(goresan);
    if (!kotak) return false;
    return [
      { x: kotak.kiri, y: kotak.atas },
      { x: kotak.kanan, y: kotak.atas },
      { x: kotak.kiri, y: kotak.bawah },
      { x: kotak.kanan, y: kotak.bawah },
    ].every(titik => titikDalamPoligon(titik.x, titik.y, laso));
  }
  return goresan.titik.every(titik => titikDalamPoligon(titik.x, titik.y, laso));
};

/** Batas titik min/maks ternormalisasi dari sekumpulan goresan. */
export const batasGoresan = (daftar: Pick<Goresan, 'titik'>[]): BatasGoresan | null => {
  let kiri = Infinity;
  let atas = Infinity;
  let kanan = -Infinity;
  let bawah = -Infinity;
  for (const goresan of daftar) {
    for (const titik of goresan.titik) {
      if (titik.x < kiri) kiri = titik.x;
      if (titik.x > kanan) kanan = titik.x;
      if (titik.y < atas) atas = titik.y;
      if (titik.y > bawah) bawah = titik.y;
    }
  }
  if (!Number.isFinite(kiri)) return null;
  return { kiri, atas, kanan, bawah };
};

/** Kotak seleksi di koordinat px kanvas, menutup setengah ketebalan garis dan dibatasi ke kanvas. */
export const kotakTampilanSeleksi = (
  daftar: Pick<Goresan, 'titik' | 'tebal' | 'alat'>[],
  lebar: number,
  tinggi: number,
): KotakTampilan | null => {
  const batas = batasGoresan(daftar);
  if (!batas || lebar <= 0 || tinggi <= 0) return null;
  let tebalMaks = 0;
  for (const goresan of daftar) {
    if (goresan.alat === 'teks') continue;
    tebalMaks = Math.max(tebalMaks, tebalTampilanGoresan(goresan));
  }
  const tepi = tebalMaks / 2;
  const x1 = Math.max(0, Math.min(lebar, batas.kiri * lebar - tepi));
  const y1 = Math.max(0, Math.min(tinggi, batas.atas * tinggi - tepi));
  const x2 = Math.max(x1, Math.min(lebar, batas.kanan * lebar + tepi));
  const y2 = Math.max(y1, Math.min(tinggi, batas.bawah * tinggi + tepi));
  return { x: x1, y: y1, lebar: x2 - x1, tinggi: y2 - y1 };
};

/** Batasi pergeseran (ternormalisasi) agar seluruh goresan terpilih tetap di dalam kanvas. */
export const batasiGeser = (batas: BatasGoresan, dx: number, dy: number) => ({
  dx: Math.min(1 - batas.kanan, Math.max(-batas.kiri, dx)),
  dy: Math.min(1 - batas.bawah, Math.max(-batas.atas, dy)),
});

export const geserGoresan = (goresan: Goresan, dx: number, dy: number): Goresan => ({
  ...goresan,
  titik: goresan.titik.map(titik => ({
    ...titik,
    x: batasi01(titik.x + dx),
    y: batasi01(titik.y + dy),
  })),
});

const TEBAL_MINIMUM = 0.5;

/** Perbesar/perkecil goresan secara proporsional terhadap titik jangkar (ternormalisasi). */
export const skalaGoresan = (
  goresan: Goresan,
  jangkarX: number,
  jangkarY: number,
  faktor: number,
): Goresan => ({
  ...goresan,
  tebal: Math.max(TEBAL_MINIMUM, goresan.tebal * faktor),
  titik: goresan.titik.map(titik => ({
    ...titik,
    x: batasi01(jangkarX + (titik.x - jangkarX) * faktor),
    y: batasi01(jangkarY + (titik.y - jangkarY) * faktor),
  })),
});

/** Faktor skala terbesar agar goresan terpilih (ditambatkan di jangkar) tetap di dalam kanvas. */
export const batasFaktorSkala = (
  batas: BatasGoresan,
  jangkarX: number,
  jangkarY: number,
): number => {
  const faktorSumbu = (jangkar: number, ujung: number): number => {
    const selisih = ujung - jangkar;
    if (Math.abs(selisih) < 1e-9) return Infinity;
    return selisih > 0 ? (1 - jangkar) / selisih : jangkar / -selisih;
  };
  const ujungX = jangkarX <= batas.kiri ? batas.kanan : batas.kiri;
  const ujungY = jangkarY <= batas.atas ? batas.bawah : batas.atas;
  return Math.min(faktorSumbu(jangkarX, ujungX), faktorSumbu(jangkarY, ujungY));
};

/** Ganti goresan ber-id sama dengan versi barunya, urutan daftar dipertahankan. */
export const gabungPerubahanGoresan = (daftar: Goresan[], diubah: Goresan[]): Goresan[] => {
  const peta = new Map(diubah.map(item => [item.id, item]));
  return daftar.map(item => peta.get(item.id) ?? item);
};

export interface UkuranKotakTeks {
  lebar: number;
  tinggi: number;
}

/** Ukuran kotak teks px berdasarkan jumlah baris dan pengukur lebar baris (measureText). */
export const ukuranKotakTeks = (
  teks: string,
  ukuran: number,
  ukurLebar: (baris: string, ukuran: number) => number,
): UkuranKotakTeks => {
  const baris = teks.split('\n');
  let lebarMaks = 0;
  for (const item of baris) {
    lebarMaks = Math.max(lebarMaks, ukurLebar(item, ukuran));
  }
  return {
    lebar: Math.max(1, Math.ceil(lebarMaks)),
    tinggi: Math.max(1, Math.ceil(Math.max(1, baris.length) * ukuran * TINGGI_BARIS_TEKS)),
  };
};

export interface OpsiGoresanTeks {
  teks: string;
  warna: string;
  ukuran: number;
  lebarKanvas: number;
  tinggiKanvas: number;
  ukurLebar: (baris: string, ukuran: number) => number;
  xPx?: number;
  yPx?: number;
  tengah?: boolean;
}

/** Buat objek teks; ukuran font mengecil bila teks melebihi kanvas dan posisi selalu di dalam kanvas. */
export const buatGoresanTeks = (opsi: OpsiGoresanTeks): Goresan | null => {
  const teks = opsi.teks.replace(/\r\n?/g, '\n').trim();
  if (!teks) return null;
  const { lebarKanvas, tinggiKanvas, ukurLebar } = opsi;
  if (!(lebarKanvas > 0) || !(tinggiKanvas > 0)) return null;

  let ukuran = Math.max(8, opsi.ukuran);
  let kotak = ukuranKotakTeks(teks, ukuran, ukurLebar);
  if (kotak.lebar > lebarKanvas) {
    ukuran = Math.max(8, Math.floor((ukuran * lebarKanvas) / kotak.lebar));
    kotak = ukuranKotakTeks(teks, ukuran, ukurLebar);
  }
  if (kotak.tinggi > tinggiKanvas) {
    ukuran = Math.max(8, Math.floor((ukuran * tinggiKanvas) / kotak.tinggi));
    kotak = ukuranKotakTeks(teks, ukuran, ukurLebar);
  }

  const lebar = Math.min(kotak.lebar, lebarKanvas);
  const tinggi = Math.min(kotak.tinggi, tinggiKanvas);
  const xMaks = Math.max(0, lebarKanvas - lebar);
  const yMaks = Math.max(0, tinggiKanvas - tinggi);
  const x = opsi.tengah ? xMaks / 2 : Math.min(xMaks, Math.max(0, opsi.xPx ?? 0));
  const y = opsi.tengah ? yMaks / 2 : Math.min(yMaks, Math.max(0, opsi.yPx ?? 0));

  return {
    id: buatIdGoresan(),
    alat: 'teks',
    warna: opsi.warna,
    tebal: ukuran,
    teks,
    titik: [
      { x: batasi01(x / lebarKanvas), y: batasi01(y / tinggiKanvas), t: 0.5 },
      { x: batasi01((x + lebar) / lebarKanvas), y: batasi01((y + tinggi) / tinggiKanvas), t: 0.5 },
    ],
  };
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
  if (typeof obj.warna !== 'string' || typeof obj.tebal !== 'number') return null;
  if (!Number.isFinite(obj.tebal) || obj.tebal <= 0) return null;
  if (!Array.isArray(obj.titik)) return null;
  const titik = obj.titik.map(titikSah).filter((item): item is TitikGoresan => item !== null);
  const id = typeof obj.id === 'string' && obj.id ? obj.id : buatIdGoresan();

  if (obj.alat === 'teks') {
    if (typeof obj.teks !== 'string' || !obj.teks.trim() || titik.length < 2) return null;
    const kotak = batasKotakTeks({ titik });
    if (!kotak) return null;
    return {
      id,
      alat: 'teks',
      warna: obj.warna,
      tebal: obj.tebal,
      teks: obj.teks,
      titik: [
        { x: kotak.kiri, y: kotak.atas, t: 0.5 },
        { x: kotak.kanan, y: kotak.bawah, t: 0.5 },
      ],
    };
  }

  if (obj.alat !== 'pen' && obj.alat !== 'stabilo') return null;
  if (titik.length === 0) return null;
  return {
    id,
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
