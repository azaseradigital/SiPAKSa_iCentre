/**
 * Penempatan ruang peserta per acara.
 * Ruang dan penempatan disimpan di D1 (kegiatan_panitia_ruang + peserta.ruang_id);
 * helper di sini menghitung pembagian otomatis, rekap kapasitas, dan penempatan
 * untuk badge. Acara tanpa data ruang tetap memakai aturan lama di
 * kartuPesertaRuangan.ts.
 */
import { petaJenisKelaminPeserta } from './kegiatanPanitia.ts';
import { penempatanPeserta, type PenempatanBadge } from './kartuPesertaRuangan.ts';
import type { AnggotaRow, PendaftaranRow, PesertaRow, RuangRow } from '@/types/kegiatanPanitia';

/**
 * Nomor WhatsApp → digit internasional untuk tautan wa.me.
 * "0812…", "812…", dan "+62 812…" menghasilkan "62812…"; nomor tidak wajar → null.
 */
export function tautanWhatsApp(kontak: string): string | null {
  const digits = (kontak || '').replace(/\D/g, '');
  if (!digits) return null;
  let nomor = digits;
  if (nomor.startsWith('0')) nomor = `62${nomor.slice(1)}`;
  else if (nomor.startsWith('8')) nomor = `62${nomor}`;
  return /^62\d{8,13}$/.test(nomor) ? nomor : null;
}

/** Nama koordinator satu ruang, dipisah koma; entri kosong dibuang. */
export function ringkasNamaKoordinator(list: readonly { nama: string }[]): string {
  return list.map(row => (row.nama || '').trim()).filter(Boolean).join(', ');
}

/** Kontak awal saat anggota dipilih: ikuti peserta acara yang ditautkan. */
export function kontakAwalKoordinator(
  anggota: AnggotaRow | undefined,
  peserta: readonly PesertaRow[],
): string {
  const pesertaId = (anggota?.peserta_id || '').trim();
  if (!pesertaId) return '';
  return (peserta.find(row => row.id === pesertaId)?.kontak || '').trim();
}

export function urutkanRuang(ruang: readonly RuangRow[]): RuangRow[] {
  return [...ruang].sort((a, b) => (a.urutan - b.urutan) || a.nama.localeCompare(b.nama));
}

/** Nomor badge dari nama ruang: "Ruang 5" → "05"; nama tanpa angka → ''. */
export function nomorRuangSingkat(nama: string): string {
  const match = (nama || '').trim().match(/(\d+)\s*$/);
  return match ? match[1].padStart(2, '0') : '';
}

export interface LabelRuangPeserta {
  label: 'Ruang' | 'Lokasi';
  value: string;
}

/**
 * Label ruang untuk peserta di halaman publik — aturan sama dengan badge:
 * ruang akhwat bernomor menjadi "Ruang", ruang lain menjadi "Lokasi".
 */
export function labelRuangPeserta(
  ruang: { nama: string; jenis: string } | null | undefined,
): LabelRuangPeserta | null {
  const nama = (ruang?.nama || '').trim();
  if (!nama) return null;
  const nomor = nomorRuangSingkat(nama);
  if (ruang?.jenis === 'akhwat' && nomor) return { label: 'Ruang', value: nomor };
  return { label: 'Lokasi', value: nama };
}

/**
 * Badge mengikuti ruang tersimpan bila acara sudah punya data ruang. Peserta
 * tanpa ruang sengaja tidak mendapat chip/lokasi agar badge tidak menebak.
 */
export function penempatanDenganRuang(
  eventId: string,
  peserta: readonly PesertaRow[],
  ruang: readonly RuangRow[],
  pendaftaran: readonly PendaftaranRow[],
): Map<string, PenempatanBadge> {
  if (ruang.length === 0) return penempatanPeserta(eventId, peserta, pendaftaran);

  const ruangById = new Map(ruang.map(row => [row.id, row]));
  const hasil = new Map<string, PenempatanBadge>();
  for (const row of peserta) {
    const target = ruangById.get((row.ruang_id || '').trim());
    if (!target) continue;
    const nomor = nomorRuangSingkat(target.nama);
    if (target.jenis === 'akhwat' && nomor) {
      hasil.set(row.id, { jenis: 'ruang', nomor });
    } else {
      hasil.set(row.id, { jenis: 'lokasi', value: target.nama });
    }
  }
  return hasil;
}

/** Ruang tujuan satu jenis kelamin; bila tidak ada, pakai ruang umum. */
function ruangUntukJenis(ruang: readonly RuangRow[], jenis: 'akhwat' | 'ikhwan'): RuangRow[] {
  const khusus = ruang.filter(row => row.jenis === jenis);
  return khusus.length > 0 ? khusus : ruang.filter(row => row.jenis === 'umum');
}

/** Sebar merata; sisa dibagikan ke ruang awal sehingga selisih maksimal satu. */
function sebarMerata(ids: readonly string[], target: readonly RuangRow[]): Map<string, string> {
  const hasil = new Map<string, string>();
  if (target.length === 0) return hasil;

  const dasar = Math.floor(ids.length / target.length);
  const sisa = ids.length % target.length;
  let indeks = 0;
  target.forEach((room, i) => {
    const ukuran = dasar + (i < sisa ? 1 : 0);
    for (let n = 0; n < ukuran; n++) {
      const id = ids[indeks++];
      if (id) hasil.set(id, room.id);
    }
  });
  return hasil;
}

export interface OpsiBagiRuang {
  /** true: pertahankan penempatan yang ada, hanya isi peserta tanpa ruang. */
  hanyaKosong?: boolean;
}

/**
 * Bagi peserta ke ruang sesuai jenis kelaminnya. Ikhwan dan akhwat masing-masing
 * hanya ke ruang jenisnya (atau ruang umum bila jenis itu belum ada ruang).
 * Peserta tanpa data jenis kelamin diperlakukan seperti ikhwan, sama dengan
 * aturan badge lama.
 */
export function bagiRuangOtomatis(
  ruang: readonly RuangRow[],
  peserta: readonly PesertaRow[],
  pendaftaran: readonly PendaftaranRow[],
  opsi: OpsiBagiRuang = {},
): Map<string, string> {
  const rooms = urutkanRuang(ruang);
  if (rooms.length === 0) return new Map();

  const ruangById = new Map(rooms.map(row => [row.id, row]));
  const jenisKelamin = petaJenisKelaminPeserta([...pendaftaran]);
  const kelompok: Record<'akhwat' | 'ikhwan', PesertaRow[]> = { akhwat: [], ikhwan: [] };

  const hasil = new Map<string, string>();
  for (const row of peserta) {
    const tersimpan = (row.ruang_id || '').trim();
    if (opsi.hanyaKosong && tersimpan && ruangById.has(tersimpan)) {
      hasil.set(row.id, tersimpan);
      continue;
    }
    kelompok[jenisKelamin.get(row.id) === 'akhwat' ? 'akhwat' : 'ikhwan'].push(row);
  }

  for (const jenis of ['akhwat', 'ikhwan'] as const) {
    const target = ruangUntukJenis(rooms, jenis);
    if (target.length === 0) continue;
    const anggota = kelompok[jenis];

    if (opsi.hanyaKosong) {
      const beban = new Map(target.map(room => [room.id, 0]));
      for (const ruangId of hasil.values()) {
        if (beban.has(ruangId)) beban.set(ruangId, (beban.get(ruangId) || 0) + 1);
      }
      for (const row of anggota) {
        let pilihan = target[0];
        for (const room of target) {
          if ((beban.get(room.id) || 0) < (beban.get(pilihan.id) || 0)) pilihan = room;
        }
        beban.set(pilihan.id, (beban.get(pilihan.id) || 0) + 1);
        hasil.set(row.id, pilihan.id);
      }
    } else {
      const sebaran = sebarMerata(anggota.map(row => row.id), target);
      for (const [pesertaId, ruangId] of sebaran) hasil.set(pesertaId, ruangId);
    }
  }
  return hasil;
}

export interface RekapRuangBaris {
  ruang: RuangRow;
  jumlah: number;
  /** Kapasitas 0 berarti tanpa batas; kapasitas hanya peringatan lembut. */
  melebihi: boolean;
}

export interface RekapRuang {
  baris: RekapRuangBaris[];
  belumDitempatkan: number;
}

export function rekapRuang(
  ruang: readonly RuangRow[],
  peserta: readonly PesertaRow[],
): RekapRuang {
  const rooms = urutkanRuang(ruang);
  const jumlah = new Map(rooms.map(room => [room.id, 0]));
  let belum = 0;

  for (const row of peserta) {
    const ruangId = (row.ruang_id || '').trim();
    if (!ruangId || !jumlah.has(ruangId)) {
      belum += 1;
      continue;
    }
    jumlah.set(ruangId, (jumlah.get(ruangId) || 0) + 1);
  }

  return {
    baris: rooms.map(room => {
      const n = jumlah.get(room.id) || 0;
      return { ruang: room, jumlah: n, melebihi: room.kapasitas > 0 && n > room.kapasitas };
    }),
    belumDitempatkan: belum,
  };
}

/** Peserta tanpa ruang sah (kosong atau menunjuk ruang yang sudah dihapus). */
export function pesertaBelumRuang(
  peserta: readonly PesertaRow[],
  ruang: readonly RuangRow[],
): PesertaRow[] {
  const ids = new Set(ruang.map(row => row.id));
  return peserta.filter(row => {
    const ruangId = (row.ruang_id || '').trim();
    return !ruangId || !ids.has(ruangId);
  });
}
