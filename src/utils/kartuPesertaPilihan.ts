/**
 * Pilihan kartu tanda pengenal di dialog cetak: pengguna dapat mencentang
 * sebagian kartu saja lalu mencetak/mengunduh yang terpilih.
 */
export const togglePilihan = (terpilih: ReadonlySet<string>, id: string): Set<string> => {
  const next = new Set(terpilih);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
};

export const aturPilihanKelompok = (
  terpilih: ReadonlySet<string>,
  ids: readonly string[],
  aktif: boolean,
): Set<string> => {
  const next = new Set(terpilih);
  for (const id of ids) {
    if (aktif) next.add(id);
    else next.delete(id);
  }
  return next;
};

export const semuaTerpilih = (
  terpilih: ReadonlySet<string>,
  ids: readonly string[],
): boolean => ids.length > 0 && ids.every(id => terpilih.has(id));

export const saringTerpilih = <T extends { id: string }>(
  rows: readonly T[],
  terpilih: ReadonlySet<string>,
): T[] => rows.filter(row => terpilih.has(row.id));

/**
 * Saring kartu berdasarkan kata kunci pada teks yang relevan (nama, kode,
 * instansi, jabatan, ruang). Kueri kosong mengembalikan semua baris dengan
 * urutan asli; pencocokan tidak peka huruf besar/kecil.
 */
export const saringKartu = <T extends { id: string }>(
  rows: readonly T[],
  kueri: string,
  ambilTeks: (row: T) => Array<string | undefined | null>,
): T[] => {
  const needle = String(kueri ?? '').trim().toLowerCase();
  if (!needle) return [...rows];
  return rows.filter(row =>
    ambilTeks(row).some(teks => String(teks ?? '').toLowerCase().includes(needle)),
  );
};
