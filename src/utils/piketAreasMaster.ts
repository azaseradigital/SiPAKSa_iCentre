/**
 * piketAreasMaster.ts
 *
 * MASTER AREA PIKET TERPADU
 *
 * Hasil penggabungan dua sumber lama:
 *   1. Piket Umum (santri)  → PIKET_UMUM_AREAS  (id: wc_masjid, area_asrama, dst.)
 *   2. Piket Harian (petugas) → AREAS / admin_piket_areas (id numerik: Asrama, WC Masjid, dst.)
 *
 * Piket Harian kini dilebur ke Piket Umum, sehingga daftar ini menjadi
 * SATU-SATUNYA sumber area & checklist. Item yang sama persis (setelah
 * dinormalisasi) hanya disimpan sekali — lihat `dedupItems()`.
 *
 * Area khusus petugas (KBM/Kelas) tetap dikelola dari dynamic area petugas
 * dan tidak didaftarkan di sini.
 */

export type PiketAreaGroup = 'area1' | 'area2' | 'area3' | 'masjid_siang' | string;

export interface PiketAreaMaster {
  id: string;
  nama: string;
  group: PiketAreaGroup;
  keterangan: string;
  /** Checklist gabungan (item kembar sudah dibuang). */
  tugas: string[];
  /** Dari mana area ini berasal — untuk jejak/audit. */
  asal: ('umum' | 'harian')[];
}

/** Normalisasi teks item untuk deteksi kembar. */
export const normItem = (s: string) =>
  String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

/** Gabungkan beberapa daftar item, buang kembar (urutan pertama dipertahankan). */
export function dedupItems(...lists: (string[] | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) {
    for (const raw of list || []) {
      const teks = String(raw || '').trim();
      if (!teks) continue;
      const key = normItem(teks);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(teks);
    }
  }
  return out;
}

// ── Item asal Piket Harian (petugas) ─────────────────────────────────────────
// Sumber: src/utils/monicaShared.ts → AREAS
// Label dibuat spesifik per lokasi agar tidak bentrok lintas Area 1 ↔ Area 2.
const HARIAN_ASRAMA = ['Kebersihan kamar mandi', 'Kebersihan lantai asrama', 'Tempat sampah dikosongkan', 'Sepatu tersusun rapi', 'Tidak ada barang berserakan'];
const HARIAN_HALAMAN_DEPAN = ['Halaman depan bebas sampah', 'Halaman depan sudah disapu', 'Tanaman halaman depan rapi'];
const HARIAN_HALAMAN_BELAKANG = ['Halaman belakang bebas sampah', 'Halaman belakang sudah disapu', 'Drainase halaman belakang lancar'];
const HARIAN_WC_KELAS = ['Lantai WC kelas kering', 'Air WC kelas lancar', 'WC kelas tidak bau', 'Sabun WC kelas tersedia'];
const HARIAN_WC_MASJID = ['Lantai WC masjid kering', 'Air WC masjid lancar', 'WC masjid tidak bau', 'Sabun WC masjid tersedia'];
const HARIAN_WC_ASRAMA = ['Lantai WC asrama kering', 'Air WC asrama lancar', 'WC asrama tidak bau', 'Sabun WC asrama tersedia'];
/** Tanpa "Bebas Sampah" — sudah tercakup oleh item memungut sampah jemuran. */
const HARIAN_JEMURAN = ['Area jemuran rapi', 'Tali jemuran oke'];
const HARIAN_TEMUAN = ['Pintu/Jendela', 'Lampu/Listrik', 'Kran/Air', 'Plafon/Atap', 'Lain-lain'];

// ── Item asal Piket Umum (santri) ────────────────────────────────────────────
const UMUM_WC_KELAS = ['Memungut sampah di dalam WC', 'Memungut sampah di area tempat wudhu', 'Memastikan area WC kelas tetap bersih'];
const UMUM_KANTOR = ['Memungut sampah di depan & belakang kantor guru', 'Memungut sampah di sekitar kantor Mudir', 'Membersihkan lingkungan sekitar kantor'];
const UMUM_WC_MASJID = ['Memungut sampah di area WC masjid', 'Memungut sampah di tempat wudhu', 'Memastikan area WC masjid nyaman digunakan'];
const UMUM_LUAR_MASJID = ['Memungut sampah di selokan depan & belakang masjid', 'Membersihkan sampah di samping masjid', 'Memastikan lingkungan luar masjid bebas dari sampah'];
const UMUM_DALAM_MASJID = ["Merapikan Al-Qur'an dan buku", 'Menata kembali perlengkapan masjid', 'Menyapu serta memastikan area dalam masjid bersih dan rapi'];
const UMUM_PARKIRAN = ['Memungut sampah di area parkiran', 'Memungut sampah di selokan sekitar parkiran', 'Memastikan area parkir tetap bersih & tertata'];
const UMUM_ASRAMA = ['Memungut sampah di lingkungan asrama', 'Memastikan area sekitar asrama bersih dan bebas sampah', 'Merapikan jemuran dan barang santri di sekitar asrama'];
const UMUM_KANTIN = ['Memungut sampah di sekitar kantin', 'Menyapu dan membersihkan area kantin', 'Memastikan area kantin bersih dan nyaman'];
const UMUM_JEMURAN_KASIR = ['Memungut sampah di sekitar kasir', 'Memungut sampah di area jemuran', 'Memastikan area jemuran & kasir tetap bersih dan rapi'];
const UMUM_PING_PONG = ['Memungut sampah di sekitar lapangan ping pong', 'Menata peralatan ping pong', 'Menyapu serta memastikan lapangan ping pong bersih dan rapi'];
const UMUM_WC_MASJID_SIANG = ['Memungut dan membersihkan sampah di seluruh area WC masjid', 'Menyiram & memastikan lantai WC bersih', 'Memastikan perlengkapan WC tersedia (sabun, dll)'];
const UMUM_SHAF_SIANG = ["Merapikan shaf dan sajadah", "Merapikan Al-Qur'an dan buku-buku di rak", 'Memastikan area sholat bersih dan siap digunakan'];

/**
 * Master area piket terpadu.
 * Area yang sama dari dua sumber digabung jadi SATU area dengan item dedup.
 */
export const PIKET_AREAS_MASTER: PiketAreaMaster[] = [
  // ── AREA 1 ──
  {
    id: 'wc_kelas_smp', nama: 'WC Area Kelas SMP', group: 'area1', keterangan: '',
    tugas: dedupItems(UMUM_WC_KELAS, HARIAN_WC_KELAS), asal: ['umum', 'harian'],
  },
  {
    id: 'kantor_guru_mudir', nama: 'Kantor Guru & Mudir', group: 'area1', keterangan: '',
    tugas: dedupItems(UMUM_KANTOR), asal: ['umum'],
  },
  {
    id: 'wc_masjid', nama: 'WC Masjid', group: 'area1', keterangan: '',
    tugas: dedupItems(UMUM_WC_MASJID, HARIAN_WC_MASJID), asal: ['umum', 'harian'],
  },
  {
    id: 'area_luar_masjid', nama: 'Area Luar Masjid', group: 'area1', keterangan: '',
    tugas: dedupItems(UMUM_LUAR_MASJID), asal: ['umum'],
  },
  {
    id: 'area_dalam_masjid', nama: 'Area Dalam Masjid', group: 'area1', keterangan: '',
    tugas: dedupItems(UMUM_DALAM_MASJID), asal: ['umum'],
  },
  // ── AREA 1 — khusus dari Piket Harian ──
  {
    id: 'wc_asrama', nama: 'WC Asrama', group: 'area1', keterangan: '',
    tugas: dedupItems(HARIAN_WC_ASRAMA), asal: ['harian'],
  },
  {
    id: 'halaman_depan', nama: 'Halaman Depan', group: 'area1', keterangan: '',
    tugas: dedupItems(HARIAN_HALAMAN_DEPAN), asal: ['harian'],
  },
  {
    id: 'halaman_belakang', nama: 'Halaman Belakang', group: 'area1', keterangan: '',
    tugas: dedupItems(HARIAN_HALAMAN_BELAKANG), asal: ['harian'],
  },
  {
    id: 'temuan_kerusakan', nama: 'Temuan Kerusakan Fasilitas', group: 'area1',
    keterangan: 'Catat bila ada fasilitas rusak',
    tugas: dedupItems(HARIAN_TEMUAN), asal: ['harian'],
  },

  // ── AREA 2 ──
  {
    id: 'parkiran', nama: 'Parkiran Guru dan Siswa', group: 'area2', keterangan: 'Pagi, setiap hari',
    tugas: dedupItems(UMUM_PARKIRAN), asal: ['umum'],
  },
  {
    id: 'area_asrama', nama: 'Area Asrama', group: 'area2',
    keterangan: 'Pagi, setiap hari',
    tugas: dedupItems(UMUM_ASRAMA, HARIAN_ASRAMA), asal: ['umum', 'harian'],
  },
  {
    id: 'area_kantin', nama: 'Area Kantin', group: 'area2', keterangan: 'Pagi, setiap hari',
    tugas: dedupItems(UMUM_KANTIN), asal: ['umum'],
  },
  {
    id: 'jemuran_kasir', nama: 'Jemuran & Kasir', group: 'area2', keterangan: 'Pagi, setiap hari',
    tugas: dedupItems(UMUM_JEMURAN_KASIR, HARIAN_JEMURAN), asal: ['umum', 'harian'],
  },
  {
    id: 'lapangan_ping_pong', nama: 'Area Lapangan Ping Pong', group: 'area2', keterangan: 'Pagi, setiap hari',
    tugas: dedupItems(UMUM_PING_PONG), asal: ['umum'],
  },

  // ── PIKET MASJID SIANG ──
  {
    id: 'wc_masjid_siang', nama: 'Bersihkan WC Masjid (Dzuhur)', group: 'masjid_siang',
    keterangan: 'Menjelang Dzuhur — datang 11.50 WIB, selesai 12.00 WIB',
    tugas: dedupItems(UMUM_WC_MASJID_SIANG), asal: ['umum'],
  },
  {
    id: 'shaf_masjid_siang', nama: 'Shaf & Area Sholat (Dzuhur)', group: 'masjid_siang',
    keterangan: 'Menjelang Dzuhur — datang 11.50 WIB, selesai 12.00 WIB',
    tugas: dedupItems(UMUM_SHAF_SIANG), asal: ['umum'],
  },
];

export type PiketAreaMasterId = typeof PIKET_AREAS_MASTER[number]['id'];

/** Ambil area master berdasarkan grup. */
export function areasByGroup(group: PiketAreaGroup): PiketAreaMaster[] {
  return PIKET_AREAS_MASTER.filter(a => a.group === group);
}

/** Jumlah item kembar yang berhasil dihemat — untuk ditampilkan sebagai info. */
export const PIKET_DEDUP_SUMMARY = (() => {
  const perArea = PIKET_AREAS_MASTER.filter(a => a.asal.length > 1).map(a => ({
    area: a.nama,
    item: a.tugas.length,
  }));
  return { areaGabungan: perArea.length, perArea };
})();
