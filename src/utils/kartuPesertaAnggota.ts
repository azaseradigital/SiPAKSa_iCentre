/**
 * Aturan kartu tanda pengenal saat satu orang tercatat sebagai peserta sekaligus
 * panitia. Tautan eksplisit `kegiatan_panitia_anggota.peserta_id` (diatur admin
 * dari tab Peserta) memutuskan bahwa orang itu cukup menerima kartu panitia.
 * Nama tidak pernah dianggap tautan otomatis; pencocokan nama (termasuk nama
 * yang ejaannya sedikit berbeda) hanya dipakai untuk menyarankan tautan yang
 * tetap harus dikonfirmasi admin.
 */
import type { AnggotaRow, PendaftaranRow, PesertaRow, SertifikatJenis } from '../types/kegiatanPanitia';

export interface GandaPesertaPanitia {
  nama: string;
  pesertaId: string;
  anggotaId: string;
}

export const kunciNamaAnggota = (nama: string): string =>
  String(nama ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

// ─── Saran tautan untuk nama yang ejaannya sedikit berbeda ─────────────────

const tokenNama = (nama: string): string[] =>
  String(nama ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

const jarakSunting = (a: string, b: string): number => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = curr;
  }
  return prev[b.length];
};

const tokenMirip = (a: string, b: string): boolean =>
  a === b || (Math.min(a.length, b.length) >= 4 && jarakSunting(a, b) <= 1);

/**
 * Nama dianggap orang yang sama bila token nama yang lebih pendek menjadi
 * awalan nama yang lebih panjang, dengan toleransi satu beda ejaan per token
 * (`Dzaki`–`Dzaky`, `Rizki`–`Riski`). Nama satu kata hanya dicocokkan dengan
 * nama satu kata yang persis sama agar tidak menebak panggilan.
 */
export const namaAnggotaMirip = (a: string, b: string): boolean => {
  const ta = tokenNama(a);
  const tb = tokenNama(b);
  if (ta.length === 0 || tb.length === 0) return false;
  if (ta.length === 1 && tb.length === 1) return ta[0] === tb[0];
  const [pendek, panjang] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  if (pendek.length === 1) return false;
  return pendek.every((token, i) => tokenMirip(token, panjang[i]));
};

export interface SaranTautan<P, A> {
  peserta: P;
  anggota: A;
}

/**
 * Pasangan peserta–panitia yang kemungkinan orang yang sama tetapi belum
 * tertaut. Hanya pasangan yang tidak ambigu (satu lawan satu) yang disarankan;
 * panitia yang sudah tertaut dan peserta yang sudah punya panitia dilewati.
 */
export const saranTautanPanitia = <
  P extends { id: string; nama: string },
  A extends { id: string; nama: string; peserta_id?: string },
>(
  peserta: readonly P[],
  anggota: readonly A[],
): SaranTautan<P, A>[] => {
  const pesertaTertaut = new Set(
    anggota.map(row => String(row.peserta_id ?? '').trim()).filter(Boolean),
  );
  const kandidat: SaranTautan<P, A>[] = [];
  const jumlahPerPeserta = new Map<string, number>();
  for (const row of anggota) {
    if (String(row.peserta_id ?? '').trim()) continue;
    const cocok = peserta.filter(item => namaAnggotaMirip(item.nama, row.nama));
    if (cocok.length !== 1) continue;
    const target = cocok[0];
    if (pesertaTertaut.has(target.id)) continue;
    kandidat.push({ peserta: target, anggota: row });
    jumlahPerPeserta.set(target.id, (jumlahPerPeserta.get(target.id) || 0) + 1);
  }
  return kandidat.filter(pair => jumlahPerPeserta.get(pair.peserta.id) === 1);
};

/**
 * ID panitia hasil buat-baru berbentuk `pnt_<uuid>` (40 karakter) sehingga
 * tidak muat dicetak pada kartu. Hanya teks yang dipersingkat; QR tetap
 * menyimpan id penuh untuk pemindaian data.
 */
export const kodePanitiaBadge = (id: string): string => {
  const penuh = String(id ?? '').trim();
  return penuh.startsWith('pnt_') ? `PNT-${penuh.slice(4, 12).toUpperCase()}` : penuh;
};

/** Peta peserta_id → kode pendaftaran publik (mis. WKP-D001). */
export const petaKodePendaftaran = (
  pendaftaran: readonly PendaftaranRow[],
): Map<string, string> => {
  const map = new Map<string, string>();
  for (const row of pendaftaran) {
    const pesertaId = String(row.peserta_id ?? '').trim();
    if (pesertaId && !map.has(pesertaId)) map.set(pesertaId, String(row.kode ?? '').trim());
  }
  return map;
};

/**
 * Nomor peserta yang tercetak sebagai "No. Peserta" pada tanda pengenal.
 * Peserta tanpa pendaftaran tetap mendapat penanda dari id-nya.
 */
export const kodePesertaAcara = (
  pesertaId: string,
  kodeByPesertaId: ReadonlyMap<string, string>,
): string => {
  const id = String(pesertaId ?? '').trim();
  if (!id) return '';
  const kode = (kodeByPesertaId.get(id) || '').trim();
  return kode || `ID ${id.replace(/^psrt_/, '').slice(0, 8).toUpperCase()}`;
};

/** Peta peserta_id → baris panitia pertama yang menautkannya. */
const petaTautan = (anggota: readonly AnggotaRow[]): Map<string, AnggotaRow> => {
  const map = new Map<string, AnggotaRow>();
  for (const row of anggota) {
    const pesertaId = String(row.peserta_id ?? '').trim();
    if (pesertaId && !map.has(pesertaId)) map.set(pesertaId, row);
  }
  return map;
};

export const pisahkanPesertaPanitia = (
  peserta: readonly PesertaRow[],
  anggota: readonly AnggotaRow[],
): { pesertaUnik: PesertaRow[]; ganda: GandaPesertaPanitia[] } => {
  const tautan = petaTautan(anggota);
  const ganda: GandaPesertaPanitia[] = [];
  const pesertaUnik: PesertaRow[] = [];
  for (const row of peserta) {
    const panitia = tautan.get(row.id);
    if (panitia) ganda.push({ nama: row.nama, pesertaId: row.id, anggotaId: panitia.id });
    else pesertaUnik.push(row);
  }
  return { pesertaUnik, ganda };
};

/**
 * Penerima sertifikat per jenis mengikuti tautan: peserta yang tertaut panitia
 * hanya masuk jenis `panitia`, peserta lain hanya jenis `peserta`. Narasumber
 * tetap bebas dipilih dari semua peserta.
 */
export const pesertaUntukJenisSertifikat = (
  peserta: readonly PesertaRow[],
  anggota: readonly AnggotaRow[],
  jenis: SertifikatJenis,
): PesertaRow[] => {
  if (jenis === 'narasumber') return [...peserta];
  const tautan = petaTautan(anggota);
  return peserta.filter(row => (jenis === 'panitia' ? tautan.has(row.id) : !tautan.has(row.id)));
};
