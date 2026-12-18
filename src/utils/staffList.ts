const LABEL_LEMBAGA: Record<string, string> = {
  SDITA: 'SD',
  SMPITA: 'SMP',
  SMAITA: 'SMA',
  TKTA: 'TK',
  MTA: 'MTA',
  PONDOK: 'Pondok',
  YAYASAN: 'Yayasan',
};

/** Ringkas kode lembaga internal menjadi label pendek seperti di Hijrah (SD/SMP/SMA). */
export function lembagaSingkat(institution?: string | null): string {
  const raw = String(institution ?? '').trim();
  if (!raw || raw === '-') return '-';
  const parts = raw
    .split(',')
    .map((part) => {
      const token = part.trim();
      if (!token || token === '-') return '';
      return LABEL_LEMBAGA[token.toUpperCase()] || token;
    })
    .filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : '-';
}

/** Huruf inisial untuk avatar bulat di kolom Pegawai. */
export function inisialStaf(name?: string | null): string {
  const match = String(name ?? '').match(/\p{L}/u);
  return match ? match[0].toUpperCase() : '?';
}

export interface HalamanInfo {
  currentPage: number;
  totalPages: number;
  mulai: number;
  akhir: number;
}

/** Rentang baris dan nomor halaman untuk footer pagination. */
export function hitungHalaman(total: number, page: number, pageSize: number): HalamanInfo {
  const jumlah = Math.max(0, Math.floor(total));
  const ukuran = pageSize > 0 ? Math.floor(pageSize) : Math.max(jumlah, 1);
  const totalPages = Math.max(1, Math.ceil(jumlah / ukuran));
  const currentPage = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const mulai = jumlah === 0 ? 0 : (currentPage - 1) * ukuran + 1;
  const akhir = Math.min(currentPage * ukuran, jumlah);
  return { currentPage, totalPages, mulai, akhir };
}
